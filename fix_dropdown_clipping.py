import os

def rep(filepath, old, new):
    with open(filepath, 'r', encoding='utf-8') as f:
        c = f.read()
    c = c.replace(old, new)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(c)

# Files to fix
files = [
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\invoices\new\page.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\quotes\new\page.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\purchase-bills\new\page.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\delivery-challans\new\page.tsx'
]

old_wrapper = '<div className="relative">'
new_wrapper = '<div className={`relative ${open ? "z-[60]" : ""}`}>'

for p in files:
    if os.path.exists(p):
        rep(p, old_wrapper, new_wrapper)
        # Also remove overflow-hidden from the main card if present
        rep(p, 'bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm', 'bg-surface rounded-2xl border border-border-base shadow-sm')
        # Ensure the table container doesn't clip if possible, or at least has enough z-index context
        rep(p, '<div className="overflow-x-auto">', '<div className="overflow-x-auto custom-scrollbar">')

print('done dropdown fix')
