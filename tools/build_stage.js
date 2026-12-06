const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "tools/legacy/rig.html"), "utf8").split("\n");
const driver = fs.readFileSync(path.join(__dirname, "render/driver.js"), "utf8");

// 保留到 frame() 函数结束（含），之后是交互层，离线渲染用不到
let cut = src.findIndex((l) => l.indexOf("drawActBadge();") >= 0 && l.indexOf("G.act === 2") >= 0);
if (cut < 0) throw new Error("找不到 frame 循环");
// 向上找到 frame() 的闭合大括号
let end = cut;
while (src[end].trim() !== "}") end++;
const head = src.slice(0, end + 1).join("\n");

const css = `
<style id="offline">
  html,body{margin:0!important;padding:0!important;background:#000!important;overflow:hidden!important}
  header.topbar,.stage-head,.actbar,.ctl-row,.keys,.hint,.fact,.prologue,.rail,.foot{display:none!important}
  main.stage{padding:0!important;max-width:none!important;margin:0!important;display:block!important}
  .canvas-box{padding:0!important;max-width:none!important;width:auto!important}
  .canvas-box canvas{width:1000px!important;height:620px!important;border-radius:0!important}
</style>
`;

let out = head;
// 在 </head> 前插样式
out = out.replace("</head>", css + "</head>");
// 资源相对路径：stage.html 在 tools/render/ 下
out = out.replace('"../assets/', '"../../assets/');
out = out.replace(/<!--[\s\S]*?-->/g, "");
out += "\n" + driver + "\n})();\n</script>\n</body>\n</html>\n";

fs.writeFileSync(path.join(__dirname, "render/stage.html"), out);

console.log("ok");
