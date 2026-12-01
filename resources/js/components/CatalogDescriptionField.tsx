import { useEffect, useRef } from 'react';
import { sanitizeCatalogHtml } from '@/lib/catalog-html';

interface CatalogDescriptionFieldProps {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
}

export default function CatalogDescriptionField({
    value,
    onChange,
    placeholder = 'Mahsulot haqida batafsil ma’lumot, tarkibi, qo‘llanilish usuli va afzalliklarini yozing...',
}: CatalogDescriptionFieldProps) {
    const editor = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = editor.current;
        if (element && sanitizeCatalogHtml(element.innerHTML) !== value) {
            element.innerHTML = sanitizeCatalogHtml(value);
        }
    }, [value]);

    const sync = () => {
        if (editor.current)
            onChange(sanitizeCatalogHtml(editor.current.innerHTML));
    };

    const edit = (command: string, argument?: string) => {
        document.execCommand(command, false, argument);
        sync();
    };

    const addLink = () => {
        const href = window.prompt('Havola manzilini kiriting')?.trim();
        if (href && /^https?:\/\//i.test(href)) edit('createLink', href);
    };

    return (
        <div className="adm-ckeditor-wrap">
            <div className="adm-cke-fallback">
                <div
                    className="adm-cke-toolbar"
                    onMouseDown={(event) => event.preventDefault()}
                >
                    <button
                        type="button"
                        onClick={() => edit('formatBlock', 'h3')}
                        title="Sarlavha"
                    >
                        H3
                    </button>
                    <button
                        type="button"
                        onClick={() => edit('bold')}
                        title="Qalin"
                    >
                        <b>B</b>
                    </button>
                    <button
                        type="button"
                        onClick={() => edit('italic')}
                        title="Kursiv"
                    >
                        <i>I</i>
                    </button>
                    <button
                        type="button"
                        onClick={() => edit('underline')}
                        title="Tagi chizilgan"
                    >
                        <u>U</u>
                    </button>
                    <span className="adm-cke-sep" />
                    <button type="button" onClick={addLink}>
                        Havola
                    </button>
                    <button
                        type="button"
                        onClick={() => edit('insertUnorderedList')}
                    >
                        Ro‘yxat
                    </button>
                    <button
                        type="button"
                        onClick={() => edit('insertOrderedList')}
                    >
                        1. Ro‘yxat
                    </button>
                    <button
                        type="button"
                        onClick={() => edit('formatBlock', 'blockquote')}
                    >
                        Iqtibos
                    </button>
                    <button
                        type="button"
                        onClick={() =>
                            edit(
                                'insertHTML',
                                '<table><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table>',
                            )
                        }
                    >
                        Jadval
                    </button>
                    <span className="adm-cke-sep" />
                    <button type="button" onClick={() => edit('removeFormat')}>
                        Tozalash
                    </button>
                </div>
                <div
                    ref={editor}
                    className="adm-cke-editable"
                    contentEditable
                    role="textbox"
                    aria-label="Mahsulot tavsifi"
                    aria-multiline="true"
                    data-placeholder={placeholder}
                    onInput={sync}
                    onPaste={(event) => {
                        event.preventDefault();
                        const html = event.clipboardData.getData('text/html');
                        if (html) {
                            edit('insertHTML', sanitizeCatalogHtml(html));
                        } else {
                            edit(
                                'insertText',
                                event.clipboardData.getData('text/plain'),
                            );
                        }
                    }}
                    onDrop={(event) => event.preventDefault()}
                />
            </div>
        </div>
    );
}
