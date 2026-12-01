import type { LucideIcon } from 'lucide-react';

export function PanelHeading({
    group,
    title,
    description,
    icon: Icon,
}: {
    group: string;
    title: string;
    description?: string;
    icon: LucideIcon;
}) {
    return (
        <header className="panel-heading">
            <div>
                <p className="panel-kicker">{group}</p>
                <h1>{title}</h1>
                {description && (
                    <p className="panel-description">{description}</p>
                )}
            </div>
            <div className="panel-emblem" aria-hidden="true">
                <Icon strokeWidth={1.25} />
            </div>
        </header>
    );
}
