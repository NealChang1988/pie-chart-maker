import { mount } from "./shell.js";
import { isBatch1 } from "./batch1-examples.js";
import { mountBatch1 } from "./batch1-shell.js";

if (isBatch1(document.body.dataset.tool)) mountBatch1();
else mount();
