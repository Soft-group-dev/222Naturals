import { Info } from 'lucide-react';
import { useState } from 'react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

export function AdminInfo({ label, text }: { label: string; text: string }) {
    const [open, setOpen] = useState(false);

    return (
        <Tooltip open={open} onOpenChange={setOpen} delayDuration={180}>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    className="admin-info-button"
                    aria-label={`${label} haqida ma’lumot`}
                    onClick={(event) => {
                        if (
                            event.nativeEvent instanceof PointerEvent &&
                            event.nativeEvent.pointerType === 'touch'
                        ) {
                            event.preventDefault();
                            setOpen((visible) => !visible);
                        }
                    }}
                >
                    <Info size={17} strokeWidth={2} aria-hidden="true" />
                </button>
            </TooltipTrigger>
            <TooltipContent className="admin-info-tip" collisionPadding={12}>
                {text}
            </TooltipContent>
        </Tooltip>
    );
}
