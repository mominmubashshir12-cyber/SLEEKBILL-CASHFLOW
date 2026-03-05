import os

def rep(filepath, old, new):
    with open(filepath, 'r', encoding='utf-8') as f:
        c = f.read()
    c = c.replace(old, new)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(c)

# Modals
files = [
    r'c:\Users\USER\Desktop\cashflow-app\components\AppModal.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\components\QuitConfirmationModal.tsx'
]

for p in files:
    rep(p, 'bg-gray-800 hover:bg-gray-700 hover:text-white border border-gray-700 hover:border-gray-600', 'bg-surface hover:bg-surface-hover hover:text-text-primary border border-border-base hover:border-brand-primary/50')
    rep(p, 'text-gray-300', 'text-text-secondary')
    rep(p, 'text-gray-400', 'text-text-tertiary')
    rep(p, 'hover:text-white', 'hover:text-text-primary')

print('done p5')
