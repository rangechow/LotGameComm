const fs = require('fs');
const path = require('path');

function addJsExtensions(dir) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  
  files.forEach(file => {
    const fullPath = path.join(dir, file.name);
    
    if (file.isDirectory()) {
      addJsExtensions(fullPath);
    } else if (file.name.endsWith('.js')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      const originalContent = content;
      
      // 替换相对路径导入，添加.js扩展名
      content = content.replace(
        /from '\.\/([^'"\s]+)'/g,
        "from './$1.js'"
      ).replace(
        /from '\.\.\/([^'"\s]+)'/g,
        "from '../$1.js'"
      );
      
      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content);
        console.log(`Updated: ${fullPath}`);
      }
    }
  });
}

const distPath = path.join(__dirname, '..', 'dist');
console.log('Adding .js extensions to', distPath);
addJsExtensions(distPath);
console.log('Done!');
