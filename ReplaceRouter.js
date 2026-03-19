const fs = require('fs');
const path = require('path');

function walkDir(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walkDir(file));
        } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
            results.push(file);
        }
    });
    return results;
}

const targetDir = path.join(__dirname, 'app', '(app)');
const files = walkDir(targetDir);

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let original = content;

    // Check if useRouter is imported from next/navigation
    if (content.includes('import ') && content.includes('useRouter') && content.includes('next/navigation')) {
        // Option 1: It's the only import: import { useRouter } from "next/navigation";
        content = content.replace(/import\s+{\s*useRouter\s*}\s+from\s+["']next\/navigation["'];?/g, 
            'import { useRouter } from "@/hooks/useSafeRouter";');
        
        // Option 2: It's mixed: import { useRouter, useSearchParams } from "next/navigation";
        if (content.match(/import\s+{([^}]*useRouter[^}]*)}\s+from\s+["']next\/navigation["']/)) {
            // Remove useRouter from next/navigation
            content = content.replace(/import\s+{([^}]*)}\s+from\s+["']next\/navigation["']/g, (match, p1) => {
                if (p1.includes('useRouter')) {
                    const newImports = p1.split(',').map(i => i.trim()).filter(i => i && i !== 'useRouter');
                    if (newImports.length > 0) {
                        return `import { ${newImports.join(', ')} } from "next/navigation";\nimport { useRouter } from "@/hooks/useSafeRouter";`;
                    } else {
                        return `import { useRouter } from "@/hooks/useSafeRouter";`;
                    }
                }
                return match;
            });
        }
    }

    if (content !== original) {
        fs.writeFileSync(file, content);
        console.log("Updated:", file);
    }
});
