export const IS_H5_ENV = TARO_ENV === 'h5';
// @ts-ignore - NODE_ENV 由 Taro defineConstants 注入
declare const NODE_ENV: string;
export const IS_DEV = typeof NODE_ENV !== 'undefined' ? NODE_ENV === 'development' : false;
