'use strict';

/**
 * GET /react?link=<channel post link | channel link>[&count=250][&emojis=🔥❤️😂]
 *
 *  - post link    (…/channel/CODE/123) -> single post reactions
 *  - channel link (…/channel/CODE)     -> 7-day auto reactions
 *
 * Opens the MALIYA-MD react site in a hidden browser, fills the form and submits it.
 */

const { submitReact } = require('../lib/react-engine');

const CREATOR = 'c9muzamil';
const CONTACT = '923130122643';
const MAX_COUNT = 3500;
const MAX_EMOJIS = 10;
const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '🎉', '😍', '👏', '💯', '🤩', '🥳', '🥰', '😎', '💥', '✨', '🚀', '👑', '💖'];

function out(res, code, ok, extra = {}) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = code;
    res.end(JSON.stringify({
        Creator: CREATOR,
        Contact: CONTACT,
        Status: ok ? 'done ✅' : 'Fail ✖️',
        ...extra
    }, null, 2));
}

function parseLink(value) {
    const raw = String(value || '').trim().replace(/[),.;]+$/, '');
    const m = raw.match(/^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]+)(?:\/(\d+))?\/?(?:[?#].*)?$/i);
    if (!m) return null;
    return { url: 'https://whatsapp.com/channel/' + m[1] + (m[2] ? '/' + m[2] : ''), mode: m[2] ? 'single' : 'weekly' };
}

function parseEmojis(value, fallback) {
    const text = String(value || '').replace(/[\s,，]+/g, '').replace(/\uFE0F/g, '');
    if (!text) return fallback;
    const parts = Intl.Segmenter
        ? Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), p => p.segment)
        : Array.from(text);
    const list = parts.map(e => EMOJI_LIST.find(s => s.replace(/\uFE0F/g, '') === e) || e);
    if (!list.length || list.length > MAX_EMOJIS || list.some(e => !EMOJI_LIST.includes(e))) return null;
    return list;
}

module.exports = async (req, res) => {
    if (req.method === 'OPTIONS') return out(res, 204, true);

    const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    const target = parseLink(q.link);
    if (!target) {
        return out(res, 400, false, { Error: 'Send ?link= with a WhatsApp channel post link (…/channel/CODE/123) or channel link (…/channel/CODE)' });
    }

    const defaultCount = target.mode === 'weekly' ? 300 : 250;
    const count = q.count === undefined ? defaultCount : Number(q.count);
    if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
        return out(res, 400, false, { Error: 'count must be between 1 and 3500' });
    }
    const emojis = parseEmojis(q.emojis, target.mode === 'weekly' ? ['❤️', '🔥', '🚀'] : ['👍']);
    if (!emojis) return out(res, 400, false, { Error: 'emojis: 1-10 from ' + EMOJI_LIST.join('') });

    try {
        const r = await submitReact({ mode: target.mode, url: target.url, count, emojis });
        if (r.ok) return out(res, 200, true);
        return out(res, 502, false, { Error: String(r.message || 'Site rejected the request').slice(0, 200) });
    } catch (e) {
        console.error('[REACT]', e);
        return out(res, 500, false, { Error: String(e.message || e).slice(0, 200) });
    }
};
