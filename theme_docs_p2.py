import os

quotes_file = r'c:\Users\USER\Desktop\cashflow-app\app\(app)\quotes\[id]\ClientView.tsx'

def rep(old, new):
    with open(quotes_file, 'r', encoding='utf-8') as f:
        c = f.read()
    c = c.replace(old, new)
    with open(quotes_file, 'w', encoding='utf-8') as f:
        f.write(c)

rep('''    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-600/30 border-t-violet-600 rounded-full animate-spin" />
        </div>
    );''',
'''    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
        </div>
    );''')


rep('''    if (!quote) return (
        <div className="text-center py-16 text-gray-500">Quote not found. <button onClick={() => router.push("/quotes")} className="text-violet-400 hover:underline">Go back</button></div>
    );''',
'''    if (!quote) return (
        <div className="text-center py-16 text-text-tertiary">Quote not found. <button onClick={() => router.push("/quotes")} className="text-violet-500 font-medium hover:underline">Go back</button></div>
    );''')

rep('''                <div className="flex items-center gap-3">
                    <button onClick={() => router.push("/quotes")}
                        className="p-2 rounded-lg bg-gray-800/50 border border-gray-700/50 hover:bg-gray-700 transition">
                        <ArrowLeft className="w-4 h-4 text-gray-400" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-xl font-bold text-white font-mono">{quote.quoteNumber}</h1>
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold ${meta.cls}`}>
                                <StatusIcon className="w-3 h-3" />
                                {meta.label}
                            </span>
                            {isExpired && <span className="px-2 py-0.5 rounded text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 font-bold">EXPIRED</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                            <span>{fmtDate(quote.date)}</span>
                            {quote.validUntil && <span>Valid until {fmtDate(quote.validUntil)}</span>}
                        </div>
                    </div>
                </div>''',
'''                <div className="flex items-center gap-4">
                    <button onClick={() => router.push("/quotes")}
                        className="p-2.5 rounded-xl bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary hover:text-text-primary transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-black text-text-primary tracking-tight font-mono">{quote.quoteNumber}</h1>
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${meta.cls}`}>
                                <StatusIcon className="w-3.5 h-3.5" />
                                {meta.label}
                            </span>
                            {isExpired && <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-500 border border-red-500/30 font-black uppercase tracking-widest">EXPIRED</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-text-tertiary font-medium">
                            <span>{fmtDate(quote.date)}</span>
                            {quote.validUntil && <span>Valid until {fmtDate(quote.validUntil)}</span>}
                        </div>
                    </div>
                </div>''')

rep('''                    {/* View invoice if converted */}
                    {quote.convertedToInvoiceId && (
                        <button onClick={() => router.push(`/invoices/${quote.convertedToInvoiceId}`)}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 border border-gray-600 text-gray-300 text-sm font-medium hover:bg-gray-700 transition">
                            <FileText className="w-4 h-4" /> View Invoice
                        </button>
                    )}''',
'''                    {/* View invoice if converted */}
                    {quote.convertedToInvoiceId && (
                        <button onClick={() => router.push(`/invoices/${quote.convertedToInvoiceId}`)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface border border-border-base text-text-primary text-sm font-bold hover:bg-surface-hover transition-colors">
                            <FileText className="w-4 h-4" /> View Invoice
                        </button>
                    )}''')

rep('''                    {/* Status transitions */}
                    {nextStatuses.map(s => (
                        <button key={s} disabled={updatingStatus} onClick={() => updateStatus(s)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-50 border ${STATUS_META[s]?.cls}`}>
                            {updatingStatus && <Loader2 className="w-3 h-3 animate-spin" />}
                            Mark as {STATUS_META[s]?.label}
                        </button>
                    ))}

                    {/* Convert to invoice */}
                    {quote.status === "ACCEPTED" && !quote.convertedToInvoiceId && (
                        <button onClick={() => setShowConvert(true)}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition">
                            <RefreshCw className="w-4 h-4" /> Convert to Invoice
                        </button>
                    )}''',
'''                    {/* Status transitions */}
                    {nextStatuses.map(s => (
                        <button key={s} disabled={updatingStatus} onClick={() => updateStatus(s)}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition disabled:opacity-50 border hover:opacity-80 ${STATUS_META[s]?.cls}`}>
                            {updatingStatus && <Loader2 className="w-3 h-3 animate-spin" />}
                            Mark as {STATUS_META[s]?.label}
                        </button>
                    ))}

                    {/* Convert to invoice */}
                    {quote.status === "ACCEPTED" && !quote.convertedToInvoiceId && (
                        <button onClick={() => setShowConvert(true)}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black uppercase tracking-widest hover:bg-violet-700 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)]">
                            <RefreshCw className="w-4 h-4" /> Convert to Invoice
                        </button>
                    )}''')

rep('''            {/* ── Convert Modal */}
            {showConvert && quote.status === "ACCEPTED" && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowConvert(false)}>
                    <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-md space-y-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-2 mb-2">
                            <RefreshCw className="w-5 h-5 text-violet-400" />
                            <h2 className="text-lg font-bold text-white">Convert to Invoice</h2>
                        </div>
                        <p className="text-sm text-gray-400">
                            This will create a new invoice from <span className="text-white font-medium">{quote.quoteNumber}</span> for {clientName(quote)}.
                        </p>
                        <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-3 text-sm text-violet-300">
                            Grand Total: <span className="font-bold font-mono">₹{Number(quote.grandTotal).toLocaleString("en-IN")}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Invoice Date</label>
                                <input type="date" value={convDate} onChange={e => setConvDate(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-gray-700 bg-gray-800 text-white text-sm focus:outline-none focus:border-violet-500" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Due Date</label>
                                <input type="date" value={convDueDate} onChange={e => setConvDueDate(e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-gray-700 bg-gray-800 text-white text-sm focus:outline-none focus:border-violet-500" />
                            </div>
                        </div>
                        <div className="flex gap-3 pt-2">
                            <button onClick={() => setShowConvert(false)}
                                className="flex-1 py-2.5 rounded-lg border border-gray-700 text-gray-400 text-sm hover:bg-gray-800 transition">Cancel</button>
                            <button onClick={convertToInvoice} disabled={converting}
                                className="flex-[2] flex items-center justify-center gap-2 py-2.5 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 disabled:opacity-50 transition">
                                {converting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                                Create Invoice
                            </button>
                        </div>
                    </div>
                </div>
            )}''',
'''            {/* ── Convert Modal */}
            {showConvert && quote.status === "ACCEPTED" && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setShowConvert(false)}>
                    <div className="bg-surface rounded-2xl border border-border-base p-6 w-full max-w-md space-y-5 animate-in zoom-in-95 duration-200 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 rounded-full bg-violet-500/20 flex items-center justify-center">
                                <RefreshCw className="w-5 h-5 text-violet-500" />
                            </div>
                            <h2 className="text-xl font-black text-text-primary tracking-tight">Convert to Invoice</h2>
                        </div>
                        <p className="text-sm text-text-secondary">
                            This will create a new invoice from <span className="text-text-primary font-bold">{quote.quoteNumber}</span> for {clientName(quote)}.
                        </p>
                        <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-4 text-sm text-violet-500">
                            Grand Total: <span className="font-bold font-mono text-lg">₹{Number(quote.grandTotal).toLocaleString("en-IN")}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Invoice Date</label>
                                <input type="date" value={convDate} onChange={e => setConvDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Due Date</label>
                                <input type="date" value={convDueDate} onChange={e => setConvDueDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors" />
                            </div>
                        </div>
                        <div className="flex gap-3 pt-4">
                            <button onClick={() => setShowConvert(false)}
                                className="flex-1 py-3 rounded-xl border border-border-base text-text-secondary text-sm font-bold hover:bg-surface-hover transition-colors">Cancel</button>
                            <button onClick={convertToInvoice} disabled={converting}
                                className="flex-[2] flex items-center justify-center gap-2 py-3 rounded-xl bg-violet-600 text-white text-xs uppercase tracking-widest font-black hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)]">
                                {converting ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
                                Create Invoice
                            </button>
                        </div>
                    </div>
                </div>
            )}''')

rep('''                <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Client</p>
                    <p className="text-white font-bold text-lg">{clientName(quote)}</p>
                    {quote.client?.gstin && <p className="text-xs text-gray-400 font-mono mt-1">GSTIN: {quote.client.gstin}</p>}
                    {quote.client?.email && <p className="text-xs text-gray-400 mt-1">{quote.client.email}</p>}
                    {quote.client?.phone && <p className="text-xs text-gray-400">{quote.client.phone}</p>}
                    {(quote.client?.address || quote.client?.city) && (
                        <p className="text-xs text-gray-500 mt-1">
                            {[quote.client?.address, quote.client?.city, quote.client?.state].filter(Boolean).join(", ")}
                        </p>
                    )}
                </div>
                <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Quote Details</p>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-gray-400">Quote No</span><span className="text-white font-mono font-medium">{quote.quoteNumber}</span></div>
                        <div className="flex justify-between"><span className="text-gray-400">Date</span><span className="text-white">{fmtDate(quote.date)}</span></div>
                        {quote.validUntil && <div className="flex justify-between"><span className="text-gray-400">Valid Until</span><span className={isExpired ? "text-red-400" : "text-white"}>{fmtDate(quote.validUntil)}</span></div>}
                        {quote.placeOfSupply && <div className="flex justify-between"><span className="text-gray-400">Place of Supply</span><span className="text-white">{quote.placeOfSupply}</span></div>}
                    </div>
                </div>''',
'''                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Client</p>
                    <p className="text-text-primary font-black text-lg">{clientName(quote)}</p>
                    {quote.client?.gstin && <p className="text-xs text-text-secondary font-mono mt-1 font-medium">GSTIN: {quote.client.gstin}</p>}
                    {quote.client?.email && <p className="text-xs text-text-secondary mt-1">{quote.client.email}</p>}
                    {quote.client?.phone && <p className="text-xs text-text-secondary">{quote.client.phone}</p>}
                    {(quote.client?.address || quote.client?.city) && (
                        <p className="text-xs text-text-tertiary mt-2 font-medium">
                            {[quote.client?.address, quote.client?.city, quote.client?.state].filter(Boolean).join(", ")}
                        </p>
                    )}
                </div>
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Quote Details</p>
                    <div className="space-y-3 text-sm font-medium">
                        <div className="flex justify-between"><span className="text-text-secondary">Quote No</span><span className="text-text-primary font-mono font-bold tracking-tight">{quote.quoteNumber}</span></div>
                        <div className="flex justify-between"><span className="text-text-secondary">Date</span><span className="text-text-primary">{fmtDate(quote.date)}</span></div>
                        {quote.validUntil && <div className="flex justify-between"><span className="text-text-secondary">Valid Until</span><span className={isExpired ? "text-red-500 font-bold" : "text-text-primary"}>{fmtDate(quote.validUntil)}</span></div>}
                        {quote.placeOfSupply && <div className="flex justify-between"><span className="text-text-secondary">Place of Supply</span><span className="text-text-primary">{quote.placeOfSupply}</span></div>}
                    </div>
                </div>''')

rep('''            {/* ── Items Table */}
            <div className="bg-gray-800/30 rounded-2xl border border-gray-700/50 overflow-hidden">
                <div className="p-4 border-b border-gray-700/50 bg-gray-800/80">
                    <h2 className="text-xs font-semibold tracking-wider text-gray-400 uppercase">Line Items</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-900/40 text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
                                <th className="text-left px-4 py-3">#</th>
                                <th className="text-left px-4 py-3">Description</th>
                                <th className="text-left px-4 py-3">HSN</th>
                                <th className="text-right px-4 py-3">Qty</th>
                                <th className="text-left px-4 py-3">Unit</th>
                                <th className="text-right px-4 py-3">Rate</th>
                                <th className="text-right px-4 py-3">Disc%</th>
                                <th className="text-right px-4 py-3">Taxable</th>
                                <th className="text-center px-4 py-3">GST%</th>
                                {isInterState ? <th className="text-right px-4 py-3">IGST</th>
                                    : <><th className="text-right px-4 py-3">CGST</th><th className="text-right px-4 py-3">SGST</th></>}
                                <th className="text-right px-4 py-3">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {quote.items.map((item, i) => (
                                <tr key={item.id} className="border-t border-gray-700/30">
                                    <td className="px-4 py-3 text-gray-500 text-xs">{i + 1}</td>
                                    <td className="px-4 py-3">
                                        <div className="text-white font-medium">{item.description}</div>
                                        {item.sku && <div className="text-xs text-gray-500 font-mono">{item.sku}</div>}
                                    </td>
                                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">{item.hsnCode || "—"}</td>
                                    <td className="px-4 py-3 text-right text-white font-mono">{item.quantity}</td>
                                    <td className="px-4 py-3 text-gray-400 text-xs">{item.unit || "—"}</td>
                                    <td className="px-4 py-3 text-right text-gray-300 font-mono">₹{fmt2(item.rate)}</td>
                                    <td className="px-4 py-3 text-right text-gray-400 text-xs">{item.discountPercent > 0 ? `${item.discountPercent}%` : "—"}</td>
                                    <td className="px-4 py-3 text-right text-gray-300 font-mono">₹{fmt2(item.taxableAmount)}</td>
                                    <td className="px-4 py-3 text-center text-xs text-gray-400">{item.gstRate}%</td>
                                    {isInterState
                                        ? <td className="px-4 py-3 text-right text-violet-400 font-mono text-xs">₹{fmt2(item.igstAmount)}</td>
                                        : (<><td className="px-4 py-3 text-right text-blue-400 font-mono text-xs">₹{fmt2(item.cgstAmount)}</td>
                                            <td className="px-4 py-3 text-right text-blue-400 font-mono text-xs">₹{fmt2(item.sgstAmount)}</td></>)
                                    }
                                    <td className="px-4 py-3 text-right text-white font-mono font-bold">₹{fmt2(item.totalAmount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>''',
'''            {/* ── Items Table */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                    <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Line Items</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                                <th className="text-left px-5 py-4">#</th>
                                <th className="text-left px-5 py-4 min-w-[200px]">Description</th>
                                <th className="text-left px-5 py-4">HSN</th>
                                <th className="text-right px-5 py-4">Qty</th>
                                <th className="text-left px-5 py-4">Unit</th>
                                <th className="text-right px-5 py-4">Rate</th>
                                <th className="text-right px-5 py-4">Disc%</th>
                                <th className="text-right px-5 py-4">Taxable</th>
                                <th className="text-center px-5 py-4">GST%</th>
                                {isInterState ? <th className="text-right px-5 py-4">IGST</th>
                                    : <><th className="text-right px-5 py-4">CGST</th><th className="text-right px-5 py-4">SGST</th></>}
                                <th className="text-right px-5 py-4">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {quote.items.map((item, i) => (
                                <tr key={item.id} className="border-b border-border-base last:border-0 hover:bg-surface-hover transition-colors">
                                    <td className="px-5 py-4 text-text-tertiary font-bold text-xs">{i + 1}</td>
                                    <td className="px-5 py-4">
                                        <div className="text-text-primary font-bold">{item.description}</div>
                                        {item.sku && <div className="text-xs text-text-tertiary font-medium font-mono tracking-tight mt-0.5">{item.sku}</div>}
                                    </td>
                                    <td className="px-5 py-4 text-text-secondary font-mono text-xs">{item.hsnCode || "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-primary font-mono">{item.quantity}</td>
                                    <td className="px-5 py-4 text-text-secondary text-xs font-medium uppercase">{item.unit || "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-secondary font-mono">₹{fmt2(item.rate)}</td>
                                    <td className="px-5 py-4 text-right text-text-secondary font-mono">{item.discountPercent > 0 ? `${item.discountPercent}%` : "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-secondary font-mono font-medium">₹{fmt2(item.taxableAmount)}</td>
                                    <td className="px-5 py-4 text-center text-xs text-text-tertiary font-mono">{item.gstRate}%</td>
                                    {isInterState
                                        ? <td className="px-5 py-4 text-right text-violet-500 font-mono text-xs font-bold">₹{fmt2(item.igstAmount)}</td>
                                        : (<><td className="px-5 py-4 text-right text-violet-500 font-mono text-xs font-bold">₹{fmt2(item.cgstAmount)}</td>
                                            <td className="px-5 py-4 text-right text-violet-500 font-mono text-xs font-bold">₹{fmt2(item.sgstAmount)}</td></>)
                                    }
                                    <td className="px-5 py-4 text-right text-text-primary font-mono font-black tracking-tight">₹{fmt2(item.totalAmount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>''')

rep('''                {/* GST Breakdown */}
                {Object.keys(gstBreakdown).length > 0 && (
                    <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">GST Breakdown</p>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-[10px] font-semibold text-gray-500 uppercase">
                                    <th className="text-left pb-2">Rate</th>
                                    <th className="text-right pb-2">Taxable</th>
                                    {isInterState ? <th className="text-right pb-2">IGST</th>
                                        : <><th className="text-right pb-2">CGST</th><th className="text-right pb-2">SGST</th></>}
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(gstBreakdown).map(([rate, vals]) => (
                                    <tr key={rate} className="border-t border-gray-700/30">
                                        <td className="py-2 text-gray-400">{rate}%</td>
                                        <td className="py-2 text-right font-mono text-gray-300">₹{fmt2(vals.taxable)}</td>
                                        {isInterState ? <td className="py-2 text-right font-mono text-violet-400">₹{fmt2(vals.igst)}</td>
                                            : (<><td className="py-2 text-right font-mono text-blue-400">₹{fmt2(vals.cgst)}</td>
                                                <td className="py-2 text-right font-mono text-blue-400">₹{fmt2(vals.sgst)}</td></>)
                                        }
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Summary */}
                <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5 space-y-3">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Summary</p>
                    <div className="flex justify-between text-sm"><span className="text-gray-400">Subtotal</span><span className="font-mono text-gray-300">₹{fmt2(quote.subtotal)}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-gray-400">Total Tax</span><span className="font-mono text-violet-400">₹{fmt2(quote.totalTax)}</span></div>
                    <div className="border-t border-gray-700/50 pt-3 flex justify-between">
                        <span className="text-white font-bold text-lg">Grand Total</span>
                        <span className="font-mono font-bold text-2xl text-violet-400">₹{Number(quote.grandTotal).toLocaleString("en-IN")}</span>
                    </div>
                </div>''',
'''                {/* GST Breakdown */}
                {Object.keys(gstBreakdown).length > 0 && (
                    <div className="bg-surface rounded-2xl border border-border-base p-6">
                        <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>GST Breakdown</p>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-[10px] font-black text-text-tertiary uppercase tracking-widest border-b border-border-base">
                                    <th className="text-left pb-3">Rate</th>
                                    <th className="text-right pb-3">Taxable</th>
                                    {isInterState ? <th className="text-right pb-3">IGST</th>
                                        : <><th className="text-right pb-3">CGST</th><th className="text-right pb-3">SGST</th></>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-base">
                                {Object.entries(gstBreakdown).map(([rate, vals]) => (
                                    <tr key={rate}>
                                        <td className="py-3 text-text-secondary font-medium font-mono">{rate}%</td>
                                        <td className="py-3 text-right font-mono text-text-secondary font-medium">₹{fmt2(vals.taxable)}</td>
                                        {isInterState ? <td className="py-3 text-right font-mono text-violet-500 font-medium">₹{fmt2(vals.igst)}</td>
                                            : (<><td className="py-3 text-right font-mono text-violet-500 font-medium">₹{fmt2(vals.cgst)}</td>
                                                <td className="py-3 text-right font-mono text-violet-500 font-medium">₹{fmt2(vals.sgst)}</td></>)
                                        }
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Summary */}
                <div className="bg-surface hover:border-violet-500/30 transition-colors rounded-2xl border border-border-base p-6 space-y-4 shadow-sm">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Summary</p>
                    <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">Subtotal</span><span className="font-mono text-text-primary">₹{fmt2(quote.subtotal)}</span></div>
                    <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">Total Tax</span><span className="font-mono text-violet-500">₹{fmt2(quote.totalTax)}</span></div>
                    <div className="border-t border-border-base pt-4 flex justify-between items-center">
                        <span className="text-text-primary font-black uppercase tracking-widest text-xs">Grand Total</span>
                        <span className="font-mono font-black text-3xl tracking-tight text-violet-500">₹{Number(quote.grandTotal).toLocaleString("en-IN")}</span>
                    </div>
                </div>''')

rep('''                    {quote.notes && (
                        <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5">
                            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Notes</p>
                            <p className="text-sm text-gray-300 whitespace-pre-line">{quote.notes}</p>
                        </div>
                    )}
                    {quote.terms && (
                        <div className="bg-gray-800/50 rounded-2xl border border-gray-700/50 p-5">
                            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Terms &amp; Conditions</p>
                            <p className="text-sm text-gray-300 whitespace-pre-line">{quote.terms}</p>
                        </div>
                    )}''',
'''                    {quote.notes && (
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Notes</p>
                            <p className="text-sm text-text-secondary font-medium whitespace-pre-line leading-relaxed">{quote.notes}</p>
                        </div>
                    )}
                    {quote.terms && (
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Terms &amp; Conditions</p>
                            <p className="text-sm text-text-secondary font-medium whitespace-pre-line leading-relaxed">{quote.terms}</p>
                        </div>
                    )}''')

print("All done quotes")
