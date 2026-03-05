import os

def rep(filepath, old, new):
    with open(filepath, 'r', encoding='utf-8') as f:
        c = f.read()
    c = c.replace(old, new)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(c)

# reports/gst/page.tsx
p1 = r'c:\Users\USER\Desktop\cashflow-app\app\(app)\reports\gst\page.tsx'
rep(p1, 'bg-gray-800/30 rounded-2xl border border-gray-700/50', 'bg-surface rounded-2xl border border-border-base')
rep(p1, 'bg-gray-800/80 text-[10px] font-semibold tracking-wider text-gray-400 uppercase', 'bg-surface-hover/80 text-[10px] font-semibold tracking-wider text-text-secondary uppercase')
rep(p1, 'text-gray-500 text-sm', 'text-text-tertiary text-sm')
rep(p1, 'text-gray-400 hover:text-white', 'text-text-secondary hover:text-text-primary')
rep(p1, 'text-white flex', 'text-text-primary flex')
rep(p1, 'text-gray-500 mt-1', 'text-text-tertiary mt-1')
rep(p1, 'bg-gray-800/50 border border-gray-700/50', 'bg-surface border border-border-base')
rep(p1, 'text-gray-500 ml-2', 'text-text-tertiary ml-2')
rep(p1, 'text-white text-xs', 'text-text-primary text-xs')
rep(p1, 'text-gray-600', 'text-text-tertiary')
rep(p1, 'bg-gray-800 border border-gray-600 text-white', 'bg-surface border border-border-base text-text-primary')
rep(p1, 'hover:bg-gray-700', 'hover:bg-surface-hover')
rep(p1, 'bg-gray-800/50 p-1 rounded-xl border border-gray-700/50', 'bg-surface p-1 rounded-xl border border-border-base')
rep(p1, 'bg-gray-700 text-white shadow-sm', 'bg-surface-highlight text-text-primary shadow-sm')
rep(p1, 'text-gray-400 hover:text-gray-200', 'text-text-secondary hover:text-text-primary')
rep(p1, 'text-white mb-3', 'text-text-primary mb-3')
rep(p1, 'hover:bg-gray-800/30', 'hover:bg-surface-hover/50')
rep(p1, 'text-white font-mono', 'text-text-primary font-mono')
rep(p1, 'text-gray-400 text-sm', 'text-text-secondary text-sm')
rep(p1, 'text-white text-sm', 'text-text-primary text-sm')
rep(p1, 'text-gray-400 font-mono text-sm', 'text-text-secondary font-mono text-sm')
rep(p1, 'text-gray-300 font-mono text-sm', 'text-text-secondary font-mono text-sm')
rep(p1, 'text-white font-mono font-bold text-sm', 'text-text-primary font-mono font-bold text-sm')
rep(p1, 'text-gray-500 font-mono text-sm', 'text-text-tertiary font-mono text-sm')
rep(p1, 'text-white font-medium text-sm', 'text-text-primary font-medium text-sm')


# settings/business/page.tsx
p2 = r'c:\Users\USER\Desktop\cashflow-app\app\(app)\settings\business\page.tsx'
rep(p2, 'border border-gray-700 bg-gray-800 text-white text-sm focus:outline-none focus:border-brand-primary', 'border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary')
rep(p2, 'bg-gray-800/50 hover:bg-gray-700 rounded-lg border border-gray-700', 'bg-surface hover:bg-surface-hover rounded-lg border border-border-base')
rep(p2, 'text-gray-300', 'text-text-secondary')
rep(p2, 'text-white flex', 'text-text-primary flex')
rep(p2, 'text-gray-500 mt-1', 'text-text-tertiary mt-1')
rep(p2, 'bg-gray-800/30 rounded-2xl border border-gray-700/50', 'bg-surface rounded-2xl border border-border-base')
rep(p2, 'text-white flex items-center gap-2 mb-4 border-b border-gray-700', 'text-text-primary flex items-center gap-2 mb-4 border-b border-border-base')

print('done p4')
