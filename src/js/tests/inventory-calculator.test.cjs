"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"../..");
test("desktop no longer loads or exposes the removed inventory calculator",()=>{
 const html=fs.readFileSync(path.join(root,"index.html"),"utf8"),source=fs.readFileSync(path.join(root,"app.js"),"utf8"),css=fs.readFileSync(path.join(root,"styles.css"),"utf8");
 assert.doesNotMatch(html,/inventory-calculator/);assert.doesNotMatch(source,/AlphaInventoryCalculator|openInventoryCalculator|inventoryCalculatorButton|data-inventory-calculator/);assert.doesNotMatch(css,/inventory-calculator/);
 assert.equal(fs.existsSync(path.join(root,"js/inventory-calculator.js")),false);
});
