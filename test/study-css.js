import { describe, it } from 'node:test';
import studyCSS from '../src/lib/study-css.js';
import { assertNbAnomalies, assertAnomaly } from './util.js';

const specUrl = 'https://www.w3.org/TR/spec';
const specUrl2 = 'https://www.w3.org/TR/spec2';

describe('The CSS analyser', () => {
  it('reports types that look like functions', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          values: [
            {
              name: '<foo()>',
              type: 'type',
              href: specUrl + '#foo'
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssTypeMismatch',
      message: '`<foo()>` is defined as `type` instead of `function`',
      spec: { url: specUrl }
    });
  });

  it('reports functions that look like types', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          values: [
            {
              name: 'foo',
              type: 'function',
              href: specUrl + '#foo'
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssTypeMismatch',
      message: '`foo` is defined as `function` instead of `type`',
      spec: { url: specUrl }
    });
  });

  it('reports multiple definitions in unrelated specs', async () => {
    const css = {
      values: [
        {
          name: 'foo()',
          type: 'function',
          href: specUrl + '#foo'
        }
      ]
    };
    const crawlResults = [
      {
        url: specUrl,
        shortname: 'spec1',
        series: {
          shortname: 'series1'
        },
        css
      },
      {
        url: specUrl2,
        shortname: 'spec2',
        series: {
          shortname: 'series2'
        },
        css
      }
    ];
    
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssRedefined',
      message: '`foo()` gets redefined in different spec series, found definitions in spec1, spec2',
      specs: crawlResults
    });
  });

  it('does not report an extension of a function as a redefinition', async () => {
    const base = {
      name: 'foo()',
      value: 'foo(base)',
      type: 'function',
      href: specUrl + '#foo'
    };
    const extension = {
      name: 'foo()',
      value: 'foo(extension)',
      type: 'function'
    };
    const crawlResults = [
      {
        url: specUrl,
        shortname: 'spec1',
        series: {
          shortname: 'series1'
        },
        css: {
          values: [base]
        }
      },
      {
        url: specUrl2,
        shortname: 'spec2',
        series: {
          shortname: 'series2'
        },
        css: {
          values: [extension]
        }
      }
    ];

    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 0);
  });

  it('reports about scoped vs. unscoped', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          properties: [
            {
              name: 'prop',
              href: specUrl + '#prop',
              values: [
                {
                  name: 'foo()',
                  type: 'function',
                  href: specUrl + '#prop-foo'
                },
                {
                  name: 'bar()',
                  type: 'function',
                  value: 'bar(bu)',
                  href: specUrl + '#prop-bar'
                }
              ]
            }
          ],
          values: [
            {
              name: 'foo()',
              type: 'function',
              href: specUrl + '#foo'
            },
            {
              name: 'bar()',
              type: 'function',
              value: 'bar(bant)',
              href: specUrl + '#bar'
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 2);
    assertAnomaly(report, 0, {
      name: 'cssScoped',
      message: '`foo()` for `prop` is also defined without scoping in https://www.w3.org/TR/spec, same syntax',
      spec: { url: specUrl }
    });
    assertAnomaly(report, 1, {
      name: 'cssScoped',
      message: '`bar()` for `prop` is also defined without scoping in https://www.w3.org/TR/spec, syntaxes differ',
      spec: { url: specUrl }
    });
  });

  describe('Duplicate values in CSS extensions', () => {
    function property(shortname, name, syntax) {
      return {
        shortname,
        css: { properties: [{ name, ...syntax }] }
      };
    }

    it('reports the duplicate on the extending spec using the full crawl', () => {
      const base = property('css-ui', 'appearance', {
        href: specUrl + '#appearance',
        value: 'none | auto | base | base-select | <compat-auto> | <compat-special>'
      });
      const extension = property('css-forms', 'appearance', { newValues: 'base' });
      const crawlResults = [extension, base];
      const report = studyCSS([extension], { crawlResults });
      assertNbAnomalies(report, 1);
      assertAnomaly(report, 0, {
        name: 'cssDuplicateValue',
        message: '`appearance` is extended with `base`, already defined in css-ui',
        spec: { shortname: 'css-forms' }
      });
      assertNbAnomalies(studyCSS([base], { crawlResults }), 0);
    });

    it('reports each repeated alternative once across base definitions', () => {
      const report = studyCSS([
        property('css-text', 'text-align', {
          href: specUrl + '#text-align', value: 'start | end | left'
        }),
        property('css-text-4', 'text-align', {
          href: specUrl2 + '#text-align', value: 'start | end | left | <string>'
        }),
        property('css-logical', 'text-align', { newValues: 'start|center | end | start' })
      ]);
      assertNbAnomalies(report, 2);
      for (const [i, value] of ['start', 'end'].entries()) {
        assertAnomaly(report, i, {
          name: 'cssDuplicateValue',
          message: `\`text-align\` is extended with \`${value}\`, already defined in css-text, css-text-4`,
          spec: { shortname: 'css-logical' }
        });
      }
    });

    it('only compares complete top-level alternatives', () => {
      const report = studyCSS([
        property('spec1', 'prop', {
          href: specUrl + '#prop',
          value: "base-select | a || b | [ c | d | e ]+ | f(x | y | z) | 'p | q | r' | s"
        }),
        property('spec2', 'prop', {
          newValues: 'base | a | b | d | y | q | [ t | s | u ]'
        })
      ]);
      assertNbAnomalies(report, 0);
    });
  });

  it('reports extensions without base definitions', async () => {
    const css = {
      properties: [
        {
          name: 'foo',
          newValues: 'bar',
          href: specUrl + '#foo'
        }
      ]
    };
    const crawlResults = [
      {
        url: specUrl,
        shortname: 'spec1',
        css
      }
    ];

    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssMissingBaseDfn',
      message: '`foo` is extended in spec1, but base definition was not found',
      spec: { url: specUrl }
    });
  });

  it('reports extensions without base definitions for types too', async () => {
    const css = {
      values: [
        {
          name: '<foo>',
          value: 'bar',
          type: 'type'
        }
      ]
    };
    const crawlResults = [
      {
        url: specUrl,
        shortname: 'spec1',
        css
      }
    ];

    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssMissingBaseDfn',
      message: '`<foo>` is extended in spec1, but base definition was not found',
      spec: { url: specUrl }
    });
  });

  it('reports missing links back to the spec', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          properties: [
            {
              name: 'foo'
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssMissingHref',
      message: '`foo`',
      spec: { url: specUrl }
    });
  });

  it('analyzes at-rules', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          atrules: [
            {
              name: '@foo',
              value: '<string>'
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssMissingHref',
      message: '`@foo`',
      spec: { url: specUrl }
    });
  });

  it('reports placeholder values in syntaxes', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          properties: [
            {
              name: 'prop',
              href: specUrl + '#prop',
              value: 'auto | none | bikeshed-this | [ <string> <string> ]+'
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 1);
    assertAnomaly(report, 0, {
      name: 'cssPlaceholderValue',
      message: '`prop`',
      spec: { url: specUrl }
    });
  });
  
  it('reports crawl warnings', async () => {
    const crawlResults = [
      {
        url: specUrl,
        css: {
          warnings: [
            {
              "msg": "Dangling value",
              "name": "Do Not Upgrade",
              "type": "value",
              "href": "https://w3c.github.io/webappsec-upgrade-insecure-requests/#valdef-insecure-requests-policy-do-not-upgrade"
            },
            {
              "msg": "Dangling value",
              "name": "avoid-page",
              "href": "https://drafts.csswg.org/css-break-4/#valdef-break-inside-avoid-page",
              "type": "value",
              "for": "page-break-inside"
            },
            {
              "msg": "Missing definition",
              "name": "<query-in-parens>",
              "value": "... | anchored( <anchored-query> )"
            },
            {
              "msg": 'Unmergeable definition',
              "name": "scrollbar-gutter",
              "newValues": 'auto | [ [ stable | always ] && mirror? && force? ] || match-parent'
            },
            {
              "msg": "Duplicate definition",
              "name": "<my-type>",
              "type": "type"
            },
            {
              "msg": "Something looks off",
              "name": "<my-type>",
              "type": "type"
            }
          ]
        }
      }
    ];
    const report = await studyCSS(crawlResults);
    assertNbAnomalies(report, 6);
    assertAnomaly(report, 0, {
      name: 'cssWarning',
      message: 'value [`Do Not Upgrade`](https://w3c.github.io/webappsec-upgrade-insecure-requests/#valdef-insecure-requests-policy-do-not-upgrade) - Dangling value',
      spec: { url: specUrl }
    });
    assertAnomaly(report, 1, {
      name: 'cssWarning',
      message: 'value [`avoid-page`](https://drafts.csswg.org/css-break-4/#valdef-break-inside-avoid-page) for `page-break-inside` - Dangling value',
      spec: { url: specUrl }
    });
    assertAnomaly(report, 2, {
      name: 'cssWarning',
      message: '`<query-in-parens>` - Missing definition',
      spec: { url: specUrl }
    });
    assertAnomaly(report, 3, {
      name: 'cssWarning',
      message: '`scrollbar-gutter` - Unmergeable definition',
      spec: { url: specUrl }
    });
    assertAnomaly(report, 4, {
      name: 'cssWarning',
      message: 'type `<my-type>` - Duplicate definition',
      spec: { url: specUrl }
    });
    assertAnomaly(report, 5, {
      name: 'cssWarning',
      message: 'type `<my-type>` - Something looks off',
      spec: { url: specUrl }
    });
  });

  describe('when looking for white space in multipliers', () => {
    const cases = [
      { title: 'space after comma', value: '<length>{1, 4}', flagged: true },
      { title: 'spaces within braces', value: '<length>{ 2 }', flagged: true },
      { title: 'space before braces', value: '<length> {1,4}', flagged: true },
      { title: 'space within hash multiplier', value: '<length>#{1, 4}', flagged: true },
      { title: 'space before hash multiplier', value: '<length> #{1,4}', flagged: true },
      { title: 'space between hash and braces', value: '<length># {1,4}', flagged: true },
      { title: 'tight hash multiplier', value: '<length>#{1,4}', flagged: false },
      { title: 'tight multiplier', value: '<length>{1,4}', flagged: false },
      { title: 'open-ended multiplier', value: '<length>{2,}', flagged: false },
      { title: 'single count', value: '<length>{2}', flagged: false },
      { title: 'literal braces', value: '{ <declaration-list> }', flagged: false },
      { title: 'literal braces starting with a digit', value: 'a { 1fr }', flagged: false },
      { title: 'range then multiplier', value: '<length [0,∞]>{1,2}', flagged: false }
    ];

    for (const { title, value, flagged } of cases) {
      it(`${flagged ? 'reports' : 'ignores'}: ${title}`, async () => {
        const crawlResults = [{
          url: specUrl,
          css: {
            properties: [{ name: 'prop', href: specUrl + '#prop', value }]
          }
        }];
        const report = await studyCSS(crawlResults);
        assertNbAnomalies(report, flagged ? 1 : 0);
        if (flagged) {
          assertAnomaly(report, 0, {
            name: 'cssMultiplierWhitespace',
            message: '`prop`',
            spec: { url: specUrl }
          });
        }
      });
    }

    it('reports at-rule descriptors', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          atrules: [{
            name: '@page',
            href: specUrl + '#page',
            descriptors: [{ name: 'size', href: specUrl + '#size', value: '<length>{1, 2}' }]
          }]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 1);
      assertAnomaly(report, 0, {
        name: 'cssMultiplierWhitespace',
        message: '`size` for `@page`',
        spec: { url: specUrl }
      });
    });

    it('checks subsidiary at-rules and names their parent', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          atrules: [{
            name: '@page',
            href: specUrl + '#page',
            descriptors: [],
            atrules: [
              { name: '@top-left', for: '@page', value: '<length>{1, 2}' },
              { name: '@top-right', for: '@page', href: specUrl + '#right', value: 'bikeshed' },
              { name: '@bottom-left', for: '@page', href: specUrl + '#bottom', value: '<length>{1,2}' }
            ]
          }]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 3);
      assertAnomaly(report, 0, {
        name: 'cssMissingHref',
        message: '`@top-left` for `@page`',
        spec: { url: specUrl }
      });
      assertAnomaly(report, 1, {
        name: 'cssPlaceholderValue',
        message: '`@top-right` for `@page`',
        spec: { url: specUrl }
      });
      assertAnomaly(report, 2, {
        name: 'cssMultiplierWhitespace',
        message: '`@top-left` for `@page`',
        spec: { url: specUrl }
      });
    });

    it('reports top-level values', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          values: [{ name: '<foo>', type: 'type', href: specUrl + '#foo', value: '<length>{1, 2}' }]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 1);
      assertAnomaly(report, 0, {
        name: 'cssMultiplierWhitespace',
        message: '`<foo>`',
        spec: { url: specUrl }
      });
    });

    it('reports nested values', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          properties: [{
            name: 'prop',
            href: specUrl + '#prop',
            value: 'auto | <foo>',
            values: [{ name: '<foo>', type: 'type', href: specUrl + '#foo', value: '<length>{1, 2}' }]
          }]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 1);
      assertAnomaly(report, 0, {
        name: 'cssMultiplierWhitespace',
        message: '`<foo>` for `prop`',
        spec: { url: specUrl }
      });
    });

    it('names at-rule descriptor values with their at-rule', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          atrules: [{
            name: '@page',
            href: specUrl + '#page',
            descriptors: [{
              name: 'size',
              value: '<page-size>',
              values: [{ name: '<page-size>', type: 'type', href: specUrl + '#page-size', value: '<length>{1, 2}' }]
            }]
          }]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 1);
      assertAnomaly(report, 0, {
        name: 'cssMultiplierWhitespace',
        message: '`<page-size>` for `size` for `@page`',
        spec: { url: specUrl }
      });
    });

    it('reports a feature once when several syntaxes are affected', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          properties: [
            { name: 'prop', href: specUrl + '#prop', value: '<length>{1, 2}', newValues: '<length>{1, 4}' }
          ]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 1);
    });

    it('reports extensions', async () => {
      const crawlResults = [{
        url: specUrl,
        css: {
          properties: [
            { name: 'prop', href: specUrl + '#prop', value: 'auto' },
            { name: 'prop', newValues: '<length>{1, 4}' }
          ]
        }
      }];
      const report = await studyCSS(crawlResults);
      assertNbAnomalies(report, 1);
      assertAnomaly(report, 0, {
        name: 'cssMultiplierWhitespace',
        message: '`prop`',
        spec: { url: specUrl }
      });
    });
  });
});
