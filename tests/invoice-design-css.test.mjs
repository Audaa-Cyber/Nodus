import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const postcss=require('postcss');
const sources=[['merchant','nodus-merchant-invoice.html'],['payer','Invoice from Apex Studio Group — Nodus.html'],['scroll','nodus. — Thank You Scroll.html']];

// Phase 3 self-hosts the design fonts through next/font. The approved HTML
// keeps literal family names; the scoped CSS references the generated font
// variables (sometimes with a shorter generic fallback tail). Canonicalising
// every family list to one token per font lets this test keep asserting every
// other approved declaration and keyframe verbatim.
const genericTail="(?:\\s*,\\s*(?:system-ui|sans-serif|ui-sans-serif|ui-monospace|monospace|Georgia|serif|'Segoe Script'|cursive))*";
const fontStacks=[
  [new RegExp(`(?:'DM Sans'|var\\(--font-dm-sans,[^)]*\\))${genericTail}`,'g'),'<dm-sans>'],
  [new RegExp(`(?:'DM Mono'|var\\(--font-dm-mono,[^)]*\\))${genericTail}`,'g'),'<dm-mono>'],
  [new RegExp(`(?:\\bInter\\b|var\\(--font-inter,[^)]*\\))${genericTail}`,'g'),'<inter>'],
  [new RegExp(`(?:\\bCaveat\\b|var\\(--font-caveat,[^)]*\\))${genericTail}`,'g'),'<caveat>'],
  [new RegExp(`(?:'Cormorant Garamond'|var\\(--font-cormorant,[^)]*\\))${genericTail}`,'g'),'<cormorant>'],
];
const withFontVariables=value=>fontStacks.reduce((result,[pattern,replacement])=>result.replace(pattern,replacement),value);


for(const [name,file] of sources) test(`${name} CSS preserves every approved declaration and keyframe`,async()=>{
  const original=(await readFile(new URL(`../public/${file}`,import.meta.url),'utf8')).match(/<style>([\s\S]*?)<\/style>/)[1];
  const scoped=await readFile(new URL(`../src/components/designs/${name}.css`,import.meta.url),'utf8');
  // Merchant refinements are intentionally layered after the preserved template.
  const marker='/* Nodus invoice refinement:';
  const base=name==='merchant'?scoped.split(marker)[0]:name==='payer'?scoped.split('/* Nodus thermal receipt refinement: */')[0]:scoped;
  const before=postcss.parse(original),after=postcss.parse(base);
  const animations=[];before.walkAtRules('keyframes',rule=>animations.push(rule.params));
  const collect=root=>{const declarations=[];root.walkDecls(decl=>declarations.push([decl.prop,withFontVariables(decl.value.replace(new RegExp(`\\b${name}-(${animations.join('|')})\\b`,'g'),'$1')),decl.important??false]));return declarations;};
  if(name==='merchant') {
    const approved=collect(before);
    let matched=0;
    for(const declaration of collect(after)) {
      if(JSON.stringify(declaration)===JSON.stringify(approved[matched])) matched++;
    }
    assert.equal(matched,approved.length,`Missing approved declaration ${JSON.stringify(approved[matched])}`);
  } else assert.deepEqual(collect(after),collect(before));
  if(name==='merchant') {
    assert.ok(scoped.includes(marker));
    postcss.parse(scoped.slice(scoped.indexOf(marker))).walkRules(rule=>{
      for(const selector of rule.selectors) assert.ok(selector.trim().startsWith('.merchant-design'),`Unscoped refinement: ${selector}`);
    });
  }
});

test('payer isolation keeps pseudo-element selectors valid and excludes nested receipts',async()=>{
  const css=await readFile(new URL('../src/components/designs/payer.css',import.meta.url),'utf8');
  assert.doesNotMatch(css,/::(?:before|after):not\(/);
  const root=postcss.parse(css);
  root.walkRules(rule=>{if(rule.parent.name==='keyframes')return;assert.ok(rule.selector.includes(':not(:where(.scroll-design,.scroll-design *))'));});
});
