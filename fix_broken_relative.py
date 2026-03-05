import os

def rep(filepath, old, new):
    if not os.path.exists(filepath): return
    with open(filepath, 'r', encoding='utf-8') as f:
        c = f.read()
    c = c.replace(old, new)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(c)

# Files I touched
files = [
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\invoices\new\page.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\quotes\new\page.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\purchase-bills\new\page.tsx',
    r'c:\Users\USER\Desktop\cashflow-app\app\(app)\delivery-challans\new\page.tsx'
]

# The broken replacement I made
bad = '<div className={`relative ${open ? "z-[60]" : ""}`}>'
good_inner = '<div className="relative">' # For places outside SearchableSelect

for p in files:
    if not os.path.exists(p): continue
    with open(p, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # We want to keep it ONLY once per SearchableSelect (the one that actually wraps the component)
    # Actually, SearchableSelect usually starts with function SearchableSelect... { ... return ( <div className="relative">
    # The replacement I want is for the FIRST one after the function definition.
    
    # Let's just manually fix the specific files to be safe or use a better regex-like search.
    # Actually, I can just find where 'open' is NOT defined and fix it.
    
    # Simpler: replace ALL back to normal, then apply correctly.
    content = content.replace(bad, '<div className="relative">')
    
    # Now, find SearchableSelect and inject correctly.
    # It usually looks like: function SearchableSelect(...) { ... return ( <div className="relative">
    
    target = 'return (\n        <div className="relative">'
    # Try different whitespace patterns
    content = content.replace('return (\n        <div className="relative">', 'return (\n        <div className={`relative ${open ? "z-[60]" : ""}`}>')
    content = content.replace('return (\n        <div className="relative">', 'return (\n        <div className={`relative ${open ? "z-[60]" : ""}`}>')
    
    with open(p, 'w', encoding='utf-8') as f:
        f.write(content)

print("done revert and partial fix")
