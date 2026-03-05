import os

def rep(filepath, old, new):
    with open(filepath, 'r', encoding='utf-8') as f:
        c = f.read()
    c = c.replace(old, new)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(c)

# transactions/page.tsx
p = r'c:\Users\USER\Desktop\cashflow-app\app\(app)\transactions\page.tsx'
rep(p, 'bg-gray-800/30 border border-gray-700/20 hover:bg-gray-800/60', 'bg-surface border border-border-base hover:bg-surface-hover')
rep(p, 'bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700/50 text-gray-400 hover:text-white', 'bg-surface hover:bg-surface-hover border border-border-base text-text-secondary hover:text-text-primary')


# dashboard/page.tsx
p = r'c:\Users\USER\Desktop\cashflow-app\app\(app)\dashboard\page.tsx'
rep(p, 'bg-gray-800/50 rounded-2xl border border-gray-700/50 p-6 flex flex-col justify-between', 'bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm')
rep(p, 'bg-gray-800/50 rounded-2xl border border-gray-700/50 p-6 w-full h-72', 'bg-surface rounded-2xl border border-border-base p-6 w-full h-72 shadow-sm')
rep(p, 'text-gray-400 uppercase', 'text-text-tertiary uppercase tracking-widest')
rep(p, 'text-white mb-2', 'text-text-primary mb-2')
rep(p, 'text-white mb-3', 'text-text-primary mb-3')
rep(p, 'text-gray-500', 'text-text-tertiary')
rep(p, 'text-gray-400', 'text-text-secondary')
rep(p, 'bg-gray-700 h-1.5 rounded-full overflow-hidden', 'bg-surface-highlight h-1.5 rounded-full overflow-hidden border border-border-base')

print('done p1')
