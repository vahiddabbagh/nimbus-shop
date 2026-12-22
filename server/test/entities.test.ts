import { beforeAll, describe, expect, it } from 'vitest';
import { extract, initExtraction } from '../src/chat/entities.js';
import { tokenize } from '../src/chat/tokens.js';

const BRANDS = ['Stride', 'Summit', 'Nomad', 'Heritage', 'Sonic', 'Nimbus', 'Volt', 'Zen'];
beforeAll(() => initExtraction(BRANDS), 120_000);
const ent = async (text: string) => (await extract(text)).entities;

describe('tokenizer', () => {
  it('reads spelled-out numbers', () => {
    const nums = (s: string) => tokenize(s).filter((t) => t.kind === 'num').map((t) => t.value);
    expect(nums('under two hundred fifty dollars')).toEqual([250]);
    expect(nums('a couple of hoodies')).toEqual([2]);
    expect(nums('budget 1.5k')).toEqual([1500]);
    expect(nums('$1,200')).toEqual([1200]);
    expect(nums('i like this one')).toEqual([]);
  });
});

describe('numbers: value by rules, role by context vectors', () => {
  const cases: [string, Record<string, number>][] = [
    ['show me all phones max price 200', { maxPrice: 200 }],
    ['phones with price less than 200', { maxPrice: 200 }],
    ['laptops, budget 800', { maxPrice: 800 }],
    ['phones for 200 or less', { maxPrice: 200 }],
    ['phones no more than 200 dollars', { maxPrice: 200 }],
    ['cellphone 500 tops', { maxPrice: 500 }],
    ["I won't spend more than 300 on a notebook", { maxPrice: 300 }],
    ['headphones 50-100', { minPrice: 50, maxPrice: 100 }],
    ['phones between $100 and $300', { minPrice: 100, maxPrice: 300 }],
    ['shoes 100 or more', { minPrice: 100 }],
    ['jackets starting from 80', { minPrice: 80 }],
    ['shoes around 80', { minPrice: 64, maxPrice: 96 }],
    ['phones $200', { maxPrice: 200 }],
    ['bleu snekers under fifty dollars', { maxPrice: 50 }],
    ['tablets under $300 rated 4+ stars', { maxPrice: 300, minRating: 4 }],
    ['add 2 yoga mats', { quantity: 2 }],
    ['a couple of hoodies', { quantity: 2 }],
    ['track order #1042', { orderId: 1042 }],
    ['where is order 37', { orderId: 37 }],
  ];
  it.each(cases)('%s', async (text, want) => expect(await ent(text)).toMatchObject(want));

  it.each([
    ["can't go over 1200", { maxPrice: 1200 }],
    ['laptops not under 500', { minPrice: 500 }],
    ['shoes no less than 80', { minPrice: 80 }],
    ['jackets not exceeding 150', { maxPrice: 150 }],
    ['i only want to spend 200', { maxPrice: 200 }],
    ['i want a phone, 300 to 700', { minPrice: 300, maxPrice: 700 }],
  ])('negation and ranges: %s', async (text, want) => expect(await ent(text)).toMatchObject(want));

  it('does not read quantities or ratings as prices', async () => {
    const e = await ent('add 2 yoga mats rated 4 stars and up');
    expect(e.maxPrice).toBeUndefined();
    expect(e.minPrice).toBeUndefined();
    expect(e).toMatchObject({ quantity: 2, minRating: 4 });
  });
});

describe('entity linking', () => {
  it.each([
    ['cellphone', { category: 'electronics', q: 'phone' }],
    ['navy trainers', { color: 'blue', category: 'shoes', q: 'sneakers' }],
    ['a notebook for work', { category: 'electronics', q: 'laptop work' }],
    ['bleu snekers', { color: 'blue', q: 'sneakers' }],
    ['grey hoodies', { color: 'gray', q: 'hoodie' }],
    ['Sonic headphones', { brand: 'Sonic', q: 'headphones' }],
    ['rucksack', { category: 'accessories', q: 'backpack' }],
    ['show me shoes', { category: 'shoes' }],
    ['I need a new notebook', { category: 'electronics', q: 'laptop' }],
  ])('%s', async (text, want) => expect(await ent(text)).toMatchObject(want));

  it('keeps unrecognised words as search keywords and drops filler', async () => {
    expect((await ent('something for hiking')).q).toBe('hiking');
    expect((await ent('show me all phones max price 200')).q).toBe('phone');
  });
});

describe('masking for intent detection', () => {
  it.each([
    ['show me all phones max price 200', 'show me all <products> max price <price>'],
    ['add 2 yoga mats', 'add <qty> <products>'],
    ['add the yoga mat to my cart', 'add the <product> to my cart'],
    ['red Stride sneakers between 50 and 90', '<color> <brand> <products> between <price> and <price>'],
    ['where is order #12?', 'where is order <order>?'],
  ])('%s', async (text, masked) => expect((await extract(text)).masked).toBe(masked));
});

describe('ordinals and relative words', () => {
  it('masks ordinals but not "my last order" or a sort phrase', async () => {
    expect((await extract('tell me about the second one')).ordinal).toBe(1);
    expect((await extract('add the 2nd one')).ordinal).toBe(1);
    expect((await extract('the last one')).masked).toBe('the <ordinal> one');
    expect((await extract('where is my last order')).ordinal).toBeUndefined();
    expect((await extract('headphones cheapest first')).ordinal).toBeUndefined();
  });

  it('keeps "one" as a pronoun unless it counts', async () => {
    expect((await extract('the red one')).entities.quantity).toBeUndefined();
    expect((await extract('add one hoodie')).entities.quantity).toBe(1);
  });

  it('reads relative words before sort words', async () => {
    const a = await extract('something more expensive');
    expect(a.relative).toBe('pricier');
    expect(a.entities.sort).toBeUndefined();
    expect((await extract('cheaper')).relative).toBe('cheaper');
  });
});
