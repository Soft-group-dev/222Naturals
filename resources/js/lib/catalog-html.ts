import DOMPurify from 'dompurify';

export function sanitizeCatalogHtml(html: string): string {
    if (!DOMPurify.isSupported) {
        return html
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;');
    }

    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
            'a',
            'b',
            'blockquote',
            'br',
            'div',
            'em',
            'figure',
            'h2',
            'h3',
            'h4',
            'i',
            'li',
            'ol',
            'p',
            'span',
            'strong',
            'table',
            'tbody',
            'td',
            'th',
            'thead',
            'tr',
            'u',
            'ul',
        ],
        ALLOWED_ATTR: ['href', 'title', 'colspan', 'rowspan'],
        ALLOW_DATA_ATTR: false,
    });
}
