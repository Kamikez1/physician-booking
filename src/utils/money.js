import { config } from '../config.js';

export const roundMoney = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const formatter = new Intl.NumberFormat(config.locale, { style: 'currency', currency: config.currency });
export const formatMoney = (n) => formatter.format(n);
