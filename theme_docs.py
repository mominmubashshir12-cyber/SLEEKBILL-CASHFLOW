import os
import re

quotes_file = r"c:\Users\USER\Desktop\cashflow-app\app\(app)\quotes\new\page.tsx"
challans_file = r"c:\Users\USER\Desktop\cashflow-app\app\(app)\delivery-challans\new\page.tsx"

def rep(file_path, old, new):
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()
    content = content.replace(old, new)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(content)

# QUOTES

rep(quotes_file, 
"""            <button type="button" onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-gray-700 bg-gray-800/80 text-white text-sm focus:outline-none focus:border-violet-500">
                <span className={selected ? "text-white" : "text-gray-500"}>{selected ? renderLabel(selected) : placeholder}</span>
                <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>""",
"""            <button type="button" onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:outline-none focus:bg-surface focus:border-violet-500 transition-colors">
                <span className={selected ? "text-text-primary font-medium" : "text-text-tertiary"}>{selected ? renderLabel(selected) : placeholder}</span>
                <ChevronDown className={`w-4 h-4 text-text-tertiary transition-transform ${open ? "rotate-180" : ""}`} />
            </button>""")

rep(quotes_file,
"""                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden">
                        <div className="p-2 border-b border-gray-700">
                            <div className="relative">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                                <input autoFocus type="text" placeholder="Search..." value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 bg-gray-800 border border-gray-700 rounded-lg text-white text-xs focus:outline-none focus:border-violet-500" />
                            </div>
                        </div>
                        <div className="max-h-48 overflow-y-auto">
                            {emptyText && (
                                <button type="button" onClick={() => { onChange(""); setOpen(false); setQuery(""); }}
                                    className="w-full text-left px-3 py-2 text-sm text-gray-400 hover:bg-gray-800">{emptyText}</button>
                            )}
                            {filtered.map(item => (
                                <button key={item.id} type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-800 ${value === item.id ? "bg-violet-600/20 text-violet-400" : "text-white"}`}>
                                    {renderOption(item)}
                                </button>
                            ))}
                            {filtered.length === 0 && <div className="px-3 py-4 text-center text-gray-500 text-xs">No results</div>}
                        </div>
                    </div>""",
"""                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-surface border border-border-base rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="p-3 border-b border-border-base bg-surface-highlight">
                            <div className="relative">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                                <input autoFocus type="text" placeholder="Search..." value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-surface border border-border-base rounded-xl text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors" />
                            </div>
                        </div>
                        <div className="max-h-60 overflow-y-auto custom-scrollbar">
                            {emptyText && (
                                <button type="button" onClick={() => { onChange(""); setOpen(false); setQuery(""); }}
                                    className="w-full text-left px-4 py-3 text-sm text-text-tertiary font-bold hover:bg-surface-hover transition-colors">{emptyText}</button>
                            )}
                            {filtered.map(item => (
                                <button key={item.id} type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-4 py-3 text-sm hover:bg-surface-hover transition-colors ${value === item.id ? "bg-violet-500/10 text-violet-500 font-bold" : "text-text-primary font-medium"}`}>
                                    {renderOption(item)}
                                </button>
                            ))}
                            {filtered.length === 0 && <div className="px-4 py-6 text-center text-text-tertiary text-sm font-bold">No results found</div>}
                        </div>
                    </div>""")

rep(quotes_file,
"""    const inp = "w-full px-3 py-2 rounded-lg border border-gray-700 bg-gray-800/80 text-white text-sm focus:outline-none focus:border-violet-500 transition";
    const lbl = "block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1.5";""",
"""    const inp = "w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:bg-surface focus:outline-none focus:border-violet-500 transition-colors";
    const lbl = "block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1";""")

rep(quotes_file,
"""        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-600/30 border-t-violet-600 rounded-full animate-spin" />
        </div>""",
"""        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
        </div>""")

rep(quotes_file,
"""            {/* Header */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <button type="button" onClick={() => router.back()}
                        className="p-2 rounded-lg bg-gray-800/50 border border-gray-700/50 hover:bg-gray-700 transition">
                        <ArrowLeft className="w-4 h-4 text-gray-400" />
                    </button>
                    <div>
                        <h1 className="text-xl font-bold text-white">New Quotation</h1>
                        <p className="text-xs text-gray-500 mt-0.5">Customer-facing proposal / proforma</p>
                    </div>
                </div>
                <button type="submit" disabled={saving}
                    className="flex items-center gap-2 px-5 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 disabled:opacity-50 transition">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save as Draft
                </button>
            </div>""",
"""            {/* Header */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                    <button type="button" onClick={() => router.back()}
                        className="p-2.5 rounded-xl bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary hover:text-text-primary transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-text-primary">New Quotation</h1>
                        <p className="text-xs tracking-widest font-bold text-text-tertiary mt-1 uppercase">Customer-facing proposal / proforma</p>
                    </div>
                </div>
                <button type="submit" disabled={saving}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-black uppercase tracking-widest hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)]">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save as Draft
                </button>
            </div>""")

rep(quotes_file,
"""                    {/* Quote Details */}
                    <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5 space-y-4">
                        <h2 className="text-xs font-semibold tracking-wider text-gray-400 uppercase">Quote Details</h2>""",
"""                    {/* Quote Details */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 space-y-5">
                        <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                            Quote Details
                        </h2>""")

rep(quotes_file,
"""renderOption={c => <div><div className="font-medium">{c.companyName || c.person?.name}</div>{c.gstin && <div className="text-xs text-gray-400">{c.gstin}</div>}</div>} />""",
"""renderOption={c => <div><div className="font-bold">{c.companyName || c.person?.name}</div>{c.gstin && <div className="text-xs text-text-tertiary font-medium">{c.gstin}</div>}</div>} />""")

rep(quotes_file,
"""                    {/* Line Items */}
                    <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 overflow-hidden">
                        <div className="p-4 border-b border-gray-700/50 bg-gray-800/80 flex items-center justify-between">
                            <h2 className="text-xs font-semibold tracking-wider text-gray-400 uppercase">Items</h2>
                            <span className="text-xs text-gray-500">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                        </div>""",
"""                    {/* Line Items */}
                    <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                        <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                            <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                                Items
                            </h2>
                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface px-3 py-1.5 rounded-full border border-border-base">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                        </div>""")

rep(quotes_file,
"""                                    <tr className="bg-gray-900/60 text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
                                        <th className="text-left px-3 py-3 min-w-[220px]">Product / Description</th>
                                        <th className="text-left px-3 py-3 w-24">HSN</th>
                                        <th className="text-right px-3 py-3 w-20">Qty</th>
                                        <th className="text-left px-3 py-3 w-16">Unit</th>
                                        <th className="text-right px-3 py-3 w-28">Rate (₹)</th>
                                        <th className="text-right px-3 py-3 w-20">Disc%</th>
                                        <th className="text-center px-3 py-3 w-20">GST%</th>
                                        <th className="text-right px-3 py-3 w-28">Taxable (₹)</th>
                                        <th className="text-right px-3 py-3 w-28">{isInterState ? "IGST (₹)" : "CGST+SGST"}</th>
                                        <th className="text-right px-3 py-3 w-28">Total (₹)</th>
                                        <th className="w-8" />
                                    </tr>""",
"""                                    <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                                        <th className="text-left px-5 py-4 min-w-[220px]">Product / Description</th>
                                        <th className="text-left px-5 py-4 w-24">HSN</th>
                                        <th className="text-right px-5 py-4 w-20">Qty</th>
                                        <th className="text-left px-5 py-4 w-16">Unit</th>
                                        <th className="text-right px-5 py-4 w-28">Rate (₹)</th>
                                        <th className="text-right px-5 py-4 w-20">Disc%</th>
                                        <th className="text-center px-5 py-4 w-20">GST%</th>
                                        <th className="text-right px-5 py-4 w-28">Taxable (₹)</th>
                                        <th className="text-right px-5 py-4 w-28">{isInterState ? "IGST (₹)" : "CGST+SGST"}</th>
                                        <th className="text-right px-5 py-4 w-32">Total (₹)</th>
                                        <th className="w-12 px-5 py-4" />
                                    </tr>""")

rep(quotes_file,
"""                                            <tr key={item._key} className="border-t border-gray-700/30 group">
                                                <td className="px-3 py-3 align-top">
                                                    <div className="space-y-1.5">
                                                        <SearchableSelect items={products} value={item.productId} onChange={pid => selectProduct(idx, pid)}
                                                            placeholder="Select product..."
                                                            renderLabel={p => p.name}
                                                            renderOption={p => <div><div className="font-medium">{p.name}</div><div className="text-xs text-gray-400">{p.sku && `SKU: ${p.sku}`}{p.hsnCode && ` · HSN: ${p.hsnCode}`}</div></div>}
                                                            emptyText="— Custom item" />
                                                        <input type="text" required placeholder="Description *" value={item.description}
                                                            onChange={e => updateItem(idx, "description", e.target.value)}
                                                            className="w-full px-2 py-1.5 rounded-lg border border-gray-700/50 bg-transparent text-white text-xs placeholder:text-gray-600 focus:outline-none focus:border-violet-500/50" />
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 align-top pt-4">
                                                    <input type="text" value={item.hsnCode} onChange={e => updateItem(idx, "hsnCode", e.target.value)}
                                                        className="w-full px-2 py-1.5 rounded border border-gray-700/50 bg-gray-900/50 text-white text-xs font-mono focus:outline-none focus:border-violet-500/50" placeholder="—" />
                                                </td>
                                                <td className="px-3 py-3 align-top pt-4">
                                                    <input type="number" min="0.01" step="any" required value={item.quantity}
                                                        onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                                        className="w-full px-2 py-1.5 rounded border border-gray-700/50 bg-gray-900/50 text-white text-xs text-right font-mono focus:outline-none" />
                                                </td>
                                                <td className="px-3 py-3 align-top pt-4">
                                                    <input type="text" value={item.unit} onChange={e => updateItem(idx, "unit", e.target.value)}
                                                        className="w-full px-2 py-1.5 rounded border border-gray-700/50 bg-gray-900/50 text-white text-xs uppercase focus:outline-none" />
                                                </td>
                                                <td className="px-3 py-3 align-top pt-4">
                                                    <input type="number" min="0" step="any" required value={item.rate}
                                                        onChange={e => updateItem(idx, "rate", Number(e.target.value))}
                                                        className="w-full px-2 py-1.5 rounded border border-gray-700/50 bg-gray-900/50 text-white text-xs text-right font-mono focus:outline-none" />
                                                </td>
                                                <td className="px-3 py-3 align-top pt-4">
                                                    <input type="number" min="0" max="100" step="any" value={item.discountPercent}
                                                        onChange={e => updateItem(idx, "discountPercent", Number(e.target.value))}
                                                        className="w-full px-2 py-1.5 rounded border border-gray-700/50 bg-gray-900/50 text-white text-xs text-right font-mono focus:outline-none" />
                                                </td>
                                                <td className="px-3 py-3 align-top pt-4">
                                                    <select value={item.gstRate} onChange={e => updateItem(idx, "gstRate", Number(e.target.value))}
                                                        className="w-full px-2 py-1 rounded border border-gray-700/50 bg-gray-900/50 text-white text-xs focus:outline-none">
                                                        {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                                                    </select>
                                                </td>
                                                <td className="px-3 py-3 align-top pt-5 text-right">
                                                    <span className="text-gray-300 font-mono text-xs">{fmt2(row?.taxable || 0)}</span>
                                                </td>
                                                <td className="px-3 py-3 align-top pt-5 text-right">
                                                    <span className="text-violet-400 font-mono text-xs">
                                                        {fmt2(isInterState ? (row?.igst || 0) : ((row?.cgst || 0) + (row?.sgst || 0)))}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 align-top pt-5 text-right">
                                                    <span className="text-white font-mono text-xs font-bold">{fmt2(row?.total || 0)}</span>
                                                </td>
                                                <td className="px-2 py-3 align-top pt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button type="button" onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                                                        className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition">
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </td>
                                            </tr>""",
"""                                            <tr key={item._key} className="border-b border-border-base hover:bg-surface-hover transition-colors group">
                                                <td className="px-5 py-4 align-top">
                                                    <div className="space-y-2">
                                                        <SearchableSelect items={products} value={item.productId} onChange={pid => selectProduct(idx, pid)}
                                                            placeholder="Select product..."
                                                            renderLabel={p => p.name}
                                                            renderOption={p => <div><div className="font-bold">{p.name}</div><div className="text-xs text-text-tertiary font-medium">{p.sku && `SKU: ${p.sku}`}{p.hsnCode && ` · HSN: ${p.hsnCode}`}</div></div>}
                                                            emptyText="— Custom item" />
                                                        <input type="text" required placeholder="Description *" value={item.description}
                                                            onChange={e => updateItem(idx, "description", e.target.value)}
                                                            className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm placeholder:text-text-tertiary focus:outline-none focus:border-violet-500 transition-colors" />
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="text" value={item.hsnCode} onChange={e => updateItem(idx, "hsnCode", e.target.value)}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm font-mono focus:outline-none focus:border-violet-500 transition-colors" placeholder="—" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="number" min="0.01" step="any" required value={item.quantity}
                                                        onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="text" value={item.unit} onChange={e => updateItem(idx, "unit", e.target.value)}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm uppercase focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="number" min="0" step="any" required value={item.rate}
                                                        onChange={e => updateItem(idx, "rate", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="number" min="0" max="100" step="any" value={item.discountPercent}
                                                        onChange={e => updateItem(idx, "discountPercent", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <select value={item.gstRate} onChange={e => updateItem(idx, "gstRate", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors">
                                                        {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                                                    </select>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 text-right">
                                                    <span className="text-text-secondary font-mono text-sm font-medium">{fmt2(row?.taxable || 0)}</span>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 text-right">
                                                    <span className="text-violet-500 font-mono text-sm font-bold">
                                                        {fmt2(isInterState ? (row?.igst || 0) : ((row?.cgst || 0) + (row?.sgst || 0)))}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 text-right">
                                                    <span className="text-text-primary font-mono text-sm font-black">{fmt2(row?.total || 0)}</span>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button type="button" onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                                                        className="p-2 rounded-xl text-text-tertiary hover:text-red-500 hover:bg-red-500/10 transition-colors">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>""")

rep(quotes_file,
"""                        <div className="p-3 border-t border-gray-700/30 border-dashed">
                            <button type="button" onClick={() => setItems([...items, newItem()])}
                                className="flex items-center gap-2 px-4 py-2 rounded-lg text-gray-400 text-xs font-medium hover:bg-gray-700/50 hover:text-white transition">
                                <Plus className="w-3.5 h-3.5" /> Add Line Item
                            </button>
                        </div>""",
"""                        <div className="p-4 border-t border-border-base bg-surface-highlight flex justify-center">
                            <button type="button" onClick={() => setItems([...items, newItem()])}
                                className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-dashed border-border-base text-text-secondary text-xs font-bold uppercase tracking-widest hover:border-violet-500 hover:text-violet-500 transition-colors">
                                <Plus className="w-4 h-4" /> Add Line Item
                            </button>
                        </div>""")

rep(quotes_file,
"""                    {/* Notes + Terms */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-4">
                            <label className={lbl}>Notes</label>
                            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
                                placeholder="Any notes for the client..." className={`${inp} resize-none`} />
                        </div>
                        <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-4">
                            <label className={lbl}>Terms &amp; Conditions</label>
                            <textarea rows={3} value={terms} onChange={e => setTerms(e.target.value)}
                                placeholder="Payment terms, validity, etc." className={`${inp} resize-none`} />
                        </div>
                    </div>""",
"""                    {/* Notes + Terms */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <label className={lbl}>Notes</label>
                            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
                                placeholder="Any notes for the client..." className={`${inp} resize-none`} />
                        </div>
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <label className={lbl}>Terms &amp; Conditions</label>
                            <textarea rows={3} value={terms} onChange={e => setTerms(e.target.value)}
                                placeholder="Payment terms, validity, etc." className={`${inp} resize-none`} />
                        </div>
                    </div>""")

rep(quotes_file,
"""                {/* Totals */}
                <div>
                    <div className="sticky top-6 bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5 space-y-3">
                        <h2 className="text-xs font-semibold tracking-wider text-gray-400 uppercase mb-4">Summary</h2>
                        <div className="flex justify-between text-sm"><span className="text-gray-400">Subtotal</span><span className="font-mono text-gray-300">₹{fmt2(calc.subtotal)}</span></div>
                        <div className="border-t border-gray-700/50 pt-3 space-y-2">
                            {isInterState
                                ? <div className="flex justify-between text-sm"><span className="text-gray-400">IGST</span><span className="font-mono text-violet-400">₹{fmt2(calc.igstTotal)}</span></div>
                                : (<><div className="flex justify-between text-sm"><span className="text-gray-400">CGST</span><span className="font-mono text-violet-400">₹{fmt2(calc.cgstTotal)}</span></div>
                                    <div className="flex justify-between text-sm"><span className="text-gray-400">SGST</span><span className="font-mono text-violet-400">₹{fmt2(calc.sgstTotal)}</span></div></>)
                            }
                            <div className="flex justify-between text-sm font-semibold"><span className="text-white">Total Tax</span><span className="font-mono text-white">₹{fmt2(calc.taxTotal)}</span></div>
                        </div>
                        <div className="border-t border-gray-700/50 pt-4">
                            <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Grand Total</div>
                            <div className="text-3xl font-bold text-violet-400 font-mono">₹{calc.grand.toLocaleString("en-IN")}</div>
                        </div>
                        <button type="submit" disabled={saving}
                            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-violet-600 text-white font-medium hover:bg-violet-700 disabled:opacity-50 transition mt-4 text-sm">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Save as Draft
                        </button>
                    </div>
                </div>""",
"""                {/* Totals */}
                <div>
                    <div className="sticky top-6 bg-surface rounded-2xl border border-border-base p-6 space-y-4 shadow-sm">
                        <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-6">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                            Summary
                        </h2>
                        <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">Subtotal</span><span className="font-mono text-text-primary">₹{fmt2(calc.subtotal)}</span></div>
                        <div className="border-t border-border-base pt-4 space-y-3">
                            {isInterState
                                ? <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">IGST</span><span className="font-mono text-violet-500">₹{fmt2(calc.igstTotal)}</span></div>
                                : (<><div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">CGST</span><span className="font-mono text-violet-500">₹{fmt2(calc.cgstTotal)}</span></div>
                                    <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">SGST</span><span className="font-mono text-violet-500">₹{fmt2(calc.sgstTotal)}</span></div></>)
                            }
                            <div className="flex justify-between text-sm font-bold pt-1"><span className="text-text-primary">Total Tax</span><span className="font-mono text-text-primary">₹{fmt2(calc.taxTotal)}</span></div>
                        </div>
                        <div className="border-t border-border-base pt-5 pb-2">
                            <div className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mb-1.5">Grand Total</div>
                            <div className="text-4xl font-black text-violet-500 font-mono tracking-tight">₹{calc.grand.toLocaleString("en-IN")}</div>
                        </div>
                        <button type="submit" disabled={saving}
                            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-violet-600 text-white font-black uppercase tracking-widest text-xs hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)] mt-2">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Save as Draft
                        </button>
                    </div>
                </div>""")

print("Done QUOTES")
