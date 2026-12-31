export const SLUG = '[a-z0-9-]+';

// 記事の動く例の js（/blog/:slug/demos/:demo/script.js）
export const DEMO_SCRIPT = `/blog/${SLUG}/demos/${SLUG}/script\\.js`;

// /blog/feed はフィードの route.ts が答えるので、記事として扱わない
export const ARTICLE = '(?!feed$)[a-z0-9-]+';
