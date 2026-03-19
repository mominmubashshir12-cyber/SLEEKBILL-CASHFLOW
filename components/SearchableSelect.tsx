"use client";

import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, Plus, Check } from 'lucide-react';

interface Option {
    id: number | string;
    name: string;
}

interface SearchableSelectProps {
    options: Option[];
    value: number | string | null;
    onChange: (value: number | string | null) => void;
    placeholder?: string;
    allowCreate?: boolean;
    searchable?: boolean;
    onCreateNew?: (searchTerm: string) => void;
    className?: string;
}

export default function SearchableSelect({
    options,
    value,
    onChange,
    placeholder = "Select...",
    allowCreate = false,
    searchable = true,
    onCreateNew,
    className = ""
}: SearchableSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const sortedOptions = [...options].sort((a, b) => a.name.localeCompare(b.name));
    const filteredOptions = searchable
        ? sortedOptions.filter(option => option.name.toLowerCase().includes(searchTerm.toLowerCase()))
        : sortedOptions;

    const selectedOption = options.find(opt => opt.id === value);
    const displayValue = selectedOption ? selectedOption.name : '';

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setSearchTerm('');
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    const handleSelect = (optionId: number | string | null) => {
        onChange(optionId);
        setIsOpen(false);
        setSearchTerm('');
    };

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <div
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3 text-text-primary transition-all cursor-pointer group flex items-center justify-between
                    ${isOpen ? 'ring-2 ring-brand-primary/30 border-brand-primary/30 bg-surface-hover' : 'hover:bg-surface-hover hover:border-border-bright'}`}
            >
                {isOpen && searchable ? (
                    <div className="flex items-center gap-2 w-full">
                        <Search className="w-4 h-4 text-text-tertiary" />
                        <input
                            ref={inputRef}
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Type to find..."
                            className="w-full bg-transparent outline-none text-text-primary font-semibold text-sm placeholder:text-text-tertiary"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </div>
                ) : (
                    <>
                        <span className={`text-sm font-bold truncate ${displayValue ? "text-text-primary" : "text-text-tertiary"}`}>
                            {displayValue || placeholder}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-text-tertiary transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                    </>
                )}
            </div>

            {isOpen && (
                <div className="absolute z-[110] w-full mt-2 glass rounded-3xl shadow-2xl max-h-72 overflow-hidden flex flex-col border border-border-base animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="overflow-y-auto flex-1 scrollbar-hide py-2">
                        {/* Reset Option */}
                        <div
                            onClick={() => handleSelect(null)}
                            className="px-5 py-3 hover:bg-surface-hover cursor-pointer text-text-tertiary text-[10px] font-black uppercase tracking-widest border-b border-border-base"
                        >
                            Reset {placeholder}
                        </div>

                        {filteredOptions.map((option) => (
                            <div
                                key={option.id}
                                onClick={() => handleSelect(option.id)}
                                className={`px-5 py-3.5 hover:bg-surface-hover cursor-pointer transition-all flex items-center justify-between group
                                    ${option.id === value ? 'bg-brand-primary/10 text-brand-primary' : 'text-text-primary'}`}
                            >
                                <span className="text-sm font-bold tracking-tight">{option.name}</span>
                                {option.id === value && <Check className="w-4 h-4 text-brand-primary" />}
                            </div>
                        ))}

                        {filteredOptions.length === 0 && !allowCreate && (
                            <div className="px-5 py-10 text-text-tertiary text-[10px] font-black uppercase tracking-[0.2em] text-center italic">
                                No matches found
                            </div>
                        )}
                    </div>

                    {allowCreate && onCreateNew && searchTerm.trim() && (
                        <div
                            onClick={() => { setIsOpen(false); onCreateNew(searchTerm); setSearchTerm(''); }}
                            className="px-5 py-4 bg-brand-primary/5 hover:bg-brand-primary/10 cursor-pointer text-brand-primary text-xs font-black uppercase tracking-widest border-t border-border-base flex items-center gap-3 transition-colors"
                        >
                            <div className="p-1 bg-brand-primary/20 rounded-md">
                                <Plus className="w-3 h-3" />
                            </div>
                            Record "{searchTerm}"
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
