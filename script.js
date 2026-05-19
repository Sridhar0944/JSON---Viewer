// ============================================================
//  ELEMENT REFERENCES
// ============================================================
const input         = document.getElementById('input');
const result        = document.getElementById('result');

const leftArrow     = document.getElementById('leftArrow');
const rightArrow    = document.getElementById('rightArrow');

const compare       = document.getElementById('compare');
const checkbox      = document.getElementById('checkbox');
const compareResult = document.getElementById('compareResult');

// ============================================================
//  ORIGINAL JSON TRACKERS  (updated whenever user types)
// ============================================================
let leftOriginalJSON  = input.value;
let rightOriginalJSON = result.value;

// Master JSON is the last "clean" state used by undo/redo
let leftMasterJSON  = input.value;
let rightMasterJSON = result.value;

input.addEventListener('input',  () => { leftOriginalJSON  = input.value;  });
result.addEventListener('input', () => { rightOriginalJSON = result.value; });

// ============================================================
//  ACTIVE MODE TRACKERS
// ============================================================
let leftActiveMode  = 'text';   // 'text' | 'tree' | 'table'
let rightActiveMode = 'text';

// ============================================================
//  HELPER: build a key-value HTML table
// ============================================================
function buildTable(obj, editable = false) {
    let html = "<table border='1' style='width:100%;border-collapse:collapse;font-size:13px;font-family:\"Google Sans\",sans-serif;table-layout:fixed;'>";
    html += "<tr><th style='padding:6px 8px;width:35%;word-break:break-word;'>Key</th><th style='padding:6px 8px;width:65%;word-break:break-word;'>Value</th></tr>";
    for (let key in obj) {
        let value = obj[key];
        if (typeof value === 'object') value = JSON.stringify(value);
        html += `<tr>
            <td style='padding:6px 8px;word-break:break-word;white-space:pre-wrap;vertical-align:top;'>${key}</td>
            <td style='padding:6px 8px;word-break:break-word;white-space:pre-wrap;vertical-align:top;'${editable ? ' contenteditable="true"' : ''}>${value}</td>
        </tr>`;
    }
    html += '</table>';
    return html;
}

// ============================================================
//  HELPER: build a tree string
// ============================================================
function buildTree(obj, space = '') {
    let out = '';
    for (let key in obj) {
        if (typeof obj[key] === 'object' && obj[key] !== null) {
            out += space + key + '\n';
            out += buildTree(obj[key], space + '  ');
        } else {
            out += space + key + ' : ' + obj[key] + '\n';
        }
    }
    return out;
}

// ============================================================
//  HELPER: render a JSON object into a panel using a mode
// ============================================================
function renderIntoPanel(side, obj, mode) {
    const textarea  = side === 'left' ? input  : result;
    const container = side === 'left' ? document.querySelector('.left') : document.querySelector('.right');
    const tableId   = side === 'left' ? 'tableViewLeft' : 'tableViewRight';

    const existing = document.getElementById(tableId);
    if (existing) existing.remove();

    if (mode === 'text') {
        textarea.style.display = 'block';
        textarea.value = JSON.stringify(obj, null, 2);
        if (side === 'left') {
            leftOriginalJSON = textarea.value;
            setLeftActive(leftTextBtn);
        } else {
            rightOriginalJSON = textarea.value;
            setRightActive(rightTextBtn);
        }

    } else if (mode === 'tree') {
        textarea.style.display = 'block';
        textarea.value = buildTree(obj);
        if (side === 'left') setLeftActive(leftTreeBtn);
        else                 setRightActive(rightTreeBtn);

    } else if (mode === 'table') {
        textarea.style.display = 'none';

        const tableDiv = document.createElement('div');
        tableDiv.id = tableId;
        tableDiv.style.cssText = 'overflow:auto;max-height:400px;padding:8px;';
        tableDiv.innerHTML = buildTable(obj, false);
        container.appendChild(tableDiv);

        if (side === 'left') {
            leftTableDiv = tableDiv;
            setLeftActive(leftTableBtn);
        } else {
            rightTableDiv = tableDiv;
            setRightActive(rightTableBtn);
        }
    }
}

// ============================================================
//  HELPER: read JSON from a panel regardless of current mode
// ============================================================
function readFromPanel(side) {
    const mode    = side === 'left' ? leftActiveMode  : rightActiveMode;
    const tableId = side === 'left' ? 'tableViewLeft' : 'tableViewRight';
    const origJSON = side === 'left' ? leftOriginalJSON : rightOriginalJSON;

    if (mode === 'table') {
        const tableDiv = document.getElementById(tableId);
        if (!tableDiv) throw new Error('No table found');
        const rows = tableDiv.querySelectorAll('tr');
        const obj  = {};
        rows.forEach((row, i) => {
            if (i === 0) return;
            const cells = row.querySelectorAll('td');
            let key   = cells[0].innerText.trim();
            let value = cells[1].innerText.trim();
            try { value = JSON.parse(value); } catch {}
            obj[key] = value;
        });
        return obj;
    } else {
        return JSON.parse(origJSON);
    }
}

// ============================================================
//  TOAST MESSAGE
// ============================================================
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
}

// ============================================================
//  TAB KEY INDENT
// ============================================================
function handleTabKey(e, textarea) {
    if (e.key !== 'Tab') return;
    e.preventDefault();

    const indentType = document.querySelector("input[name='indentType']:checked");
    const indentSize = parseInt(document.getElementById('indentSize').value) || 2;
    const tabStr     = (indentType && indentType.value === 'tabs') ? '\t' : ' '.repeat(indentSize);

    const start = textarea.selectionStart;
    const end   = textarea.selectionEnd;

    if (start !== end) {
        const selected = textarea.value.substring(start, end);
        const indented = selected.split('\n').map(l => tabStr + l).join('\n');
        textarea.value = textarea.value.substring(0, start) + indented + textarea.value.substring(end);
        textarea.selectionStart = start;
        textarea.selectionEnd   = start + indented.length;
    } else {
        textarea.value = textarea.value.substring(0, start) + tabStr + textarea.value.substring(end);
        textarea.selectionStart = textarea.selectionEnd = start + tabStr.length;
    }

    textarea.dispatchEvent(new Event('input'));
}

input.addEventListener('keydown',  e => handleTabKey(e, input));
result.addEventListener('keydown', e => handleTabKey(e, result));

// ============================================================
//  TRANSFORM  →  left → right
// ============================================================
rightArrow.addEventListener('click', function () {
    if (!leftOriginalJSON.trim()) { showToast('Left Panel is Empty'); return; }
    try {
        const obj = readFromPanel('left');
        renderIntoPanel('right', obj, rightActiveMode);
        rightOriginalJSON = JSON.stringify(obj);
    } catch (err) { showToast('Error: ' + err.message); }
});

// ============================================================
//  TRANSFORM  ←  right → left
// ============================================================
leftArrow.addEventListener('click', function () {
    if (!rightOriginalJSON.trim()) { showToast('Right Panel is Empty'); return; }
    try {
        const obj = readFromPanel('right');
        renderIntoPanel('left', obj, leftActiveMode);
        leftOriginalJSON = JSON.stringify(obj);
    } catch (err) { showToast('Error: ' + err.message); }
});

// ============================================================
//  COPY CENTER ARROWS  (plain text, no mode change)
// ============================================================
const copyLeft  = document.getElementById('copyLeft');
const copyRight = document.getElementById('copyRight');

copyRight.addEventListener('click', function () {
    result.value      = input.value;
    rightOriginalJSON = input.value;
    // Keep undo stacks in sync
    undostack1.push(result.value);
    redostack1 = [];
});

copyLeft.addEventListener('click', function () {
    input.value      = result.value;
    leftOriginalJSON = result.value;
    undostack.push(input.value);
    redostack = [];
});

// ============================================================
//  COMPARE
// ============================================================
checkbox.addEventListener('click', function () {
    try {
        function getValues(obj) { return Object.values(obj).sort(); }
        function getKeys(obj)   { return Object.keys(obj).sort();   }

        const left  = JSON.parse(leftOriginalJSON);
        const right = JSON.parse(rightOriginalJSON);

        if (
            JSON.stringify(getValues(left))  === JSON.stringify(getValues(right)) &&
            JSON.stringify(getKeys(left))    === JSON.stringify(getKeys(right))
        ) {
            compareResult.textContent = 'No Difference';
            compareResult.style.color = 'green';
        } else {
            compareResult.textContent = 'Different';
            compareResult.style.color = 'red';
        }
    } catch (err) {
        compareResult.textContent = err.message;
        compareResult.style.color = 'red';
    }
});

// ============================================================
//  RENAME  –  LEFT
// ============================================================
const leftFileName  = document.getElementById('left-fileName');
const leftInput     = document.getElementById('rename-input');
const leftRenameBtn = document.getElementById('renameBtn');
const editIcon      = document.getElementById('edit-icon');
const leftRenameBox = document.querySelector('.rename-box');
const renameClose   = document.getElementById('rename-close');

editIcon.addEventListener('click',      () => { leftRenameBox.style.display = 'block'; });
leftRenameBtn.addEventListener('click', () => {
    leftFileName.textContent = leftInput.value;
    leftRenameBox.style.display = 'none';
});
renameClose.addEventListener('click',   () => { leftRenameBox.style.display = 'none'; });

// ============================================================
//  RENAME  –  RIGHT
// ============================================================
const rightEditIcon    = document.getElementById('rightEditIcon');
const rightRenameInput = document.getElementById('right-rename-input');
const rightRenameBtn   = document.getElementById('rightRenameBtn');
const rightFileName    = document.getElementById('rightFIleName');
const rightClose       = document.getElementById('right-rename-close');
const rightRenameBox   = document.querySelector('.rename-box1');

rightEditIcon.addEventListener('click',  () => { rightRenameBox.style.display = 'block'; });
rightRenameBtn.addEventListener('click', () => {
    rightFileName.textContent = rightRenameInput.value;
    rightRenameBox.style.display = 'none';
});
rightClose.addEventListener('click',     () => { rightRenameBox.style.display = 'none'; });

// ============================================================
//  EXPAND / FULLSCREEN
// ============================================================
const expand      = document.getElementById('expand');
const expandRight = document.getElementById('expandRight');
const leftPanel   = document.querySelector('.left');
const rightPanel  = document.querySelector('.right');
const btns        = document.querySelector('.buttons');
let activePanel   = null;

expand.addEventListener('click', function () {
    if (activePanel !== 'left') {
        leftPanel.classList.add('fullscreen');
        rightPanel.classList.add('hidden');
        btns.classList.add('hidden');
        document.body.style.overflow = 'hidden';
        activePanel = 'left';
    } else { restore(); }
});

expandRight.addEventListener('click', function () {
    if (activePanel !== 'right') {
        rightPanel.classList.add('fullscreen');
        leftPanel.classList.add('hidden');
        btns.classList.add('hidden');
        document.body.style.overflow = 'hidden';
        activePanel = 'right';
    } else { restore(); }
});

function restore() {
    leftPanel.classList.remove('fullscreen', 'hidden');
    rightPanel.classList.remove('fullscreen', 'hidden');
    btns.classList.remove('hidden');
    document.body.style.overflow = 'auto';
    activePanel = null;
}

// ============================================================
//  UNDO / REDO – LEFT  (capped stack)
// ============================================================
const MAX_STACK = 100;
let undostack = [input.value];
let redostack = [];

input.addEventListener('input', function () {
    if (undostack[undostack.length - 1] !== input.value) {
        undostack.push(input.value);
        if (undostack.length > MAX_STACK) undostack.shift();
        redostack = [];
    }
});

document.getElementById('undoBtn').addEventListener('click', function () {
    if (undostack.length > 1) {
        redostack.push(undostack.pop());
        input.value      = undostack[undostack.length - 1];
        leftOriginalJSON = input.value;
        leftMasterJSON   = input.value;
    }
});

document.getElementById('redoBtn').addEventListener('click', function () {
    if (redostack.length > 0) {
        const val = redostack.pop();
        undostack.push(val);
        input.value      = val;
        leftOriginalJSON = val;
        leftMasterJSON   = val;
    }
});

// ============================================================
//  UNDO / REDO – RIGHT  (capped stack)
// ============================================================
let undostack1 = [result.value];
let redostack1 = [];

result.addEventListener('input', function () {
    if (undostack1[undostack1.length - 1] !== result.value) {
        undostack1.push(result.value);
        if (undostack1.length > MAX_STACK) undostack1.shift();
        redostack1 = [];
    }
});

document.getElementById('undo').addEventListener('click', function () {
    if (undostack1.length > 1) {
        redostack1.push(undostack1.pop());
        result.value      = undostack1[undostack1.length - 1];
        rightOriginalJSON = result.value;
        rightMasterJSON   = result.value;
    }
});

document.getElementById('redo').addEventListener('click', function () {
    if (redostack1.length > 0) {
        const val = redostack1.pop();
        undostack1.push(val);
        result.value      = val;
        rightOriginalJSON = val;
        rightMasterJSON   = val;
    }
});

// ============================================================
//  FORMAT ICONS  –  LEFT
// ============================================================
const leftAlign = document.getElementById('leftAlign');
const lists     = document.getElementById('lists');

leftAlign.addEventListener('click', function () {
    try   { input.value = JSON.stringify(JSON.parse(input.value), null, 2); }
    catch (err) { input.value = err.message; }
});

// FIX: was JSON.stringify(obj, 2) — second arg is replacer, not indent
lists.addEventListener('click', function () {
    try   { input.value = JSON.stringify(JSON.parse(input.value)); }
    catch { input.value = 'Invalid JSON'; }
});

function updateLeftFormatIcons() {
    const hide = leftActiveMode === 'table';
    leftAlign.style.display = hide ? 'none' : '';
    lists.style.display     = hide ? 'none' : '';
}

// ============================================================
//  FORMAT ICONS  –  RIGHT
// ============================================================
const rightAlign  = document.getElementById('rightAlign');
const rightIndent = document.getElementById('rightIndent');

rightAlign.addEventListener('click', function () {
    try   { result.value = JSON.stringify(JSON.parse(result.value), null, 2); }
    catch (err) { result.value = err.message; }
});

rightIndent.addEventListener('click', function () {
    try   { result.value = JSON.stringify(JSON.parse(result.value)); }
    catch (err) { result.value = err.message; }
});

function updateRightFormatIcons() {
    const hide = rightActiveMode === 'table';
    rightAlign.style.display  = hide ? 'none' : '';
    rightIndent.style.display = hide ? 'none' : '';
}

// ============================================================
//  LEFT PANEL  –  text / tree / table  (mode buttons)
// ============================================================
let leftTableDiv = null;

const leftTextBtn  = document.getElementById('textMode');
const leftTreeBtn  = document.getElementById('lefttreemode');
const leftTableBtn = document.querySelector('.left .modes button:nth-child(3)');

function setLeftActive(btn) {
    [leftTextBtn, leftTreeBtn, leftTableBtn].forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

leftTextBtn.addEventListener('click', function () {
    if (!leftOriginalJSON.trim()) return alert('Left panel is empty. Please enter or load JSON first.');
    leftActiveMode = 'text';
    setLeftActive(leftTextBtn);
    if (leftTableDiv) { leftTableDiv.remove(); leftTableDiv = null; }
    input.style.display = 'block';
    try   { input.value = JSON.stringify(JSON.parse(leftOriginalJSON), null, 2); }
    catch { input.value = leftOriginalJSON; }
    updateLeftFormatIcons();
});

leftTreeBtn.addEventListener('click', function () {
    if (!leftOriginalJSON.trim()) return alert('Left panel is empty. Please enter or load JSON first.');
    leftActiveMode = 'tree';
    setLeftActive(leftTreeBtn);
    if (leftTableDiv) { leftTableDiv.remove(); leftTableDiv = null; }
    input.style.display = 'block';
    try   { input.value = buildTree(JSON.parse(leftOriginalJSON)); }
    catch { input.value = 'Error: Invalid JSON'; }
    updateLeftFormatIcons();
});

leftTableBtn.addEventListener('click', function () {
    if (!leftOriginalJSON.trim()) return alert('Left panel is empty. Please enter or load JSON first.');
    leftActiveMode = 'table';
    setLeftActive(leftTableBtn);
    updateLeftFormatIcons();
    try {
        const obj = JSON.parse(leftOriginalJSON);
        input.style.display = 'none';
        if (leftTableDiv) leftTableDiv.remove();

        leftTableDiv = document.createElement('div');
        leftTableDiv.id = 'tableViewLeft';
        leftTableDiv.style.cssText = 'overflow:auto;max-height:400px;padding:8px;';
        leftTableDiv.innerHTML = buildTable(obj, false);
        document.querySelector('.left').appendChild(leftTableDiv);
    } catch {
        alert('Invalid JSON in left panel');
    }
});

// LEFT  Edit / Extract
const editBtn    = document.getElementById('editTable');
const extractBtn = document.getElementById('extractTable');

editBtn.addEventListener('click', () => {
    if (!leftTableDiv) return alert('Click TABLE first');
    leftTableDiv.querySelectorAll('td:nth-child(2)').forEach(cell => {
        cell.setAttribute('contenteditable', 'true');
        cell.style.background = '#fff8dc';
    });
});

extractBtn.addEventListener('click', () => {
    if (!leftTableDiv) return alert('Click TABLE first');
    const newObj = {};
    leftTableDiv.querySelectorAll('tr').forEach((row, i) => {
        if (i === 0) return;
        const cells = row.querySelectorAll('td');
        let key   = cells[0].innerText.trim();
        let value = cells[1].innerText.trim();
        try { value = JSON.parse(value); } catch {}
        newObj[key] = value;
    });
    leftTableDiv.remove(); leftTableDiv = null;
    input.style.display = 'block';
    input.value = JSON.stringify(newObj, null, 2);
    leftOriginalJSON = input.value;
    leftActiveMode = 'text';
    setLeftActive(leftTextBtn);
    updateLeftFormatIcons();
});

// ============================================================
//  RIGHT PANEL  –  text / tree / table  (mode buttons)
// ============================================================
let rightTableDiv = null;

const rightTextBtn  = document.getElementById('rightText');
const rightTreeBtn  = document.getElementById('treeMode');
const rightTableBtn = document.querySelector('.right .modes button:nth-child(3)');

function setRightActive(btn) {
    [rightTextBtn, rightTreeBtn, rightTableBtn].forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

rightTextBtn.addEventListener('click', function () {
    if (!rightOriginalJSON.trim()) return alert('Right panel is empty. Please enter or load JSON first.');
    rightActiveMode = 'text';
    setRightActive(rightTextBtn);
    if (rightTableDiv) { rightTableDiv.remove(); rightTableDiv = null; }
    result.style.display = 'block';
    try   { result.value = JSON.stringify(JSON.parse(rightOriginalJSON), null, 2); }
    catch { result.value = rightOriginalJSON; }
    updateRightFormatIcons();
});

rightTreeBtn.addEventListener('click', function () {
    if (!rightOriginalJSON.trim()) return alert('Right panel is empty. Please enter or load JSON first.');
    rightActiveMode = 'tree';
    setRightActive(rightTreeBtn);
    if (rightTableDiv) { rightTableDiv.remove(); rightTableDiv = null; }
    result.style.display = 'block';
    try   { result.value = buildTree(JSON.parse(rightOriginalJSON)); }
    catch { result.value = 'Error: Invalid JSON'; }
    updateRightFormatIcons();
});

rightTableBtn.addEventListener('click', function () {
    if (!rightOriginalJSON.trim()) return alert('Right panel is empty. Please enter or load JSON first.');
    rightActiveMode = 'table';
    setRightActive(rightTableBtn);
    updateRightFormatIcons();
    try {
        const obj = JSON.parse(rightOriginalJSON);
        result.style.display = 'none';
        if (rightTableDiv) rightTableDiv.remove();

        rightTableDiv = document.createElement('div');
        rightTableDiv.id = 'tableViewRight';
        rightTableDiv.style.cssText = 'overflow:auto;max-height:400px;padding:8px;';
        rightTableDiv.innerHTML = buildTable(obj, false);
        document.querySelector('.right').appendChild(rightTableDiv);
    } catch {
        alert('Invalid JSON in right panel');
    }
});

// RIGHT  Edit / Extract
const editBtnRight    = document.getElementById('editTableRight');
const extractBtnRight = document.getElementById('extractTableRight');

editBtnRight.addEventListener('click', () => {
    if (!rightTableDiv) return alert('Click TABLE first');
    rightTableDiv.querySelectorAll('td:nth-child(2)').forEach(cell => {
        cell.setAttribute('contenteditable', 'true');
        cell.style.background = '#fff8dc';
    });
});

extractBtnRight.addEventListener('click', () => {
    if (!rightTableDiv) return alert('Click TABLE first');
    const newObj = {};
    rightTableDiv.querySelectorAll('tr').forEach((row, i) => {
        if (i === 0) return;
        const cells = row.querySelectorAll('td');
        let key   = cells[0].innerText.trim();
        let value = cells[1].innerText.trim();
        try { value = JSON.parse(value); } catch {}
        newObj[key] = value;
    });
    rightTableDiv.remove(); rightTableDiv = null;
    result.style.display = 'block';
    result.value = JSON.stringify(newObj, null, 2);
    rightOriginalJSON = result.value;
    rightActiveMode = 'text';
    setRightActive(rightTextBtn);
    updateRightFormatIcons();
});

// ============================================================
//  FILE OPEN  –  LEFT
// ============================================================
const fileBtn   = document.getElementById('fileBtn');
const fileInput = document.getElementById('fileInput');

fileBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
        alert('Please select a JSON file only');
        fileInput.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
        const content = ev.target.result;
        if (!content) { showToast('File is empty'); fileInput.value = ''; return; }
        try {
            JSON.parse(content);
            input.value      = content;
            leftOriginalJSON = content;
            alert(file.name + ' uploaded successfully');
        } catch {
            alert('Invalid JSON file');
            fileInput.value = '';
        }
    };
    reader.readAsText(file);
});

// ============================================================
//  FILE OPEN  –  RIGHT
// ============================================================
const rightFileBtn   = document.getElementById('rightFileBtn');
const rightFileInput = document.getElementById('rightFileInput');

rightFileBtn.addEventListener('click', () => rightFileInput.click());

rightFileInput.addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
        alert('Please select a JSON file only');
        rightFileInput.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
        try {
            JSON.parse(ev.target.result);
            result.value      = ev.target.result;
            rightOriginalJSON = ev.target.result;
        } catch {
            alert('Invalid JSON file');
            rightFileInput.value = '';
        }
    };
    reader.readAsText(file);
});

// ============================================================
//  SORT  –  LEFT
// ============================================================
const leftSort = document.getElementById('leftSort');
let isAsc = true;

leftSort.addEventListener('click', function () {
    try {
        const obj  = readFromPanel('left');
        const keys = Object.keys(obj).sort();
        if (!isAsc) keys.reverse();
        const sorted = {};
        keys.forEach(k => { sorted[k] = obj[k]; });
        leftOriginalJSON = JSON.stringify(sorted);
        renderIntoPanel('left', sorted, leftActiveMode);
        isAsc = !isAsc;
    } catch { input.value = 'Invalid JSON'; }
});

// ============================================================
//  SORT  –  RIGHT
// ============================================================
const rightSort = document.getElementById('rightSort');
let isAsc1 = true;

rightSort.addEventListener('click', function () {
    try {
        const obj  = readFromPanel('right');
        const keys = Object.keys(obj).sort();
        if (!isAsc1) keys.reverse();
        const sorted = {};
        keys.forEach(k => { sorted[k] = obj[k]; });
        rightOriginalJSON = JSON.stringify(sorted);
        renderIntoPanel('right', sorted, rightActiveMode);
        isAsc1 = !isAsc1;
    } catch { result.value = 'Invalid JSON'; }
});

// ============================================================
//  SEARCH  –  LEFT
// ============================================================
const searchIcon  = document.getElementById('searchIcon');
const searchBoxs  = document.querySelector('.search-boxs');
const searchBox   = document.getElementById('search-box');
const nextbtn     = document.getElementById('nextbtn');

// Snapshot before search so Cancel can restore it
let leftPreSearchJSON = '';

searchIcon.addEventListener('click', () => {
    leftPreSearchJSON = leftOriginalJSON;   // save snapshot
    searchBoxs.style.display = 'block';
});

nextbtn.addEventListener('click', function () {
    try {
        const obj     = readFromPanel('left');
        const keyword = searchBox.value.toLowerCase();
        const output  = {};
        Object.keys(obj).forEach(key => {
            if (key.toLowerCase().includes(keyword) ||
                JSON.stringify(obj[key]).toLowerCase().includes(keyword))
                output[key] = obj[key];
        });
        leftOriginalJSON = JSON.stringify(output);
        renderIntoPanel('left', output, leftActiveMode);
    } catch (err) { input.value = err.message; }
});

// Cancel: hide search bar AND restore original content
document.querySelector('.search-boxs .inputCancel').addEventListener('click', () => {
    searchBoxs.style.display = 'none';
    searchBox.value = '';
    if (leftPreSearchJSON) {
        try {
            const obj = JSON.parse(leftPreSearchJSON);
            leftOriginalJSON = leftPreSearchJSON;
            renderIntoPanel('left', obj, leftActiveMode);
        } catch {
            input.value = leftPreSearchJSON;
            leftOriginalJSON = leftPreSearchJSON;
        }
        leftPreSearchJSON = '';
    }
});

// ============================================================
//  SEARCH  –  RIGHT
// ============================================================
const rightSearch     = document.getElementById('rightSearch');
const rightSearchBoxs = document.querySelector('.right-search-boxs');
const rightSearchBox  = document.getElementById('right-search-box');
const rightNextBtn    = document.getElementById('right-nextbtn');

let rightPreSearchJSON = '';

rightSearch.addEventListener('click', () => {
    rightPreSearchJSON = rightOriginalJSON;   // save snapshot
    rightSearchBoxs.style.display = 'block';
});

rightNextBtn.addEventListener('click', function () {
    try {
        const obj     = readFromPanel('right');
        const keyword = rightSearchBox.value.toLowerCase();
        const output  = {};
        Object.keys(obj).forEach(key => {
            if (key.toLowerCase().includes(keyword) ||
                JSON.stringify(obj[key]).toLowerCase().includes(keyword))
                output[key] = obj[key];
        });
        rightOriginalJSON = JSON.stringify(output);
        renderIntoPanel('right', output, rightActiveMode);
    } catch (err) { result.value = err.message; }
});

// Cancel: hide search bar AND restore original content
document.querySelector('.right-search-boxs .inputCancel').addEventListener('click', () => {
    rightSearchBoxs.style.display = 'none';
    rightSearchBox.value = '';
    if (rightPreSearchJSON) {
        try {
            const obj = JSON.parse(rightPreSearchJSON);
            rightOriginalJSON = rightPreSearchJSON;
            renderIntoPanel('right', obj, rightActiveMode);
        } catch {
            result.value = rightPreSearchJSON;
            rightOriginalJSON = rightPreSearchJSON;
        }
        rightPreSearchJSON = '';
    }
});

// ============================================================
//  FILTER  –  LEFT
// ============================================================
const leftFilterIcon = document.getElementById('leftFilterIcon');
const leftFilter     = document.querySelector('.leftFilter');
const filterInput    = document.getElementById('filterInput');
const filterBtn      = document.getElementById('leftbtn');

let leftPreFilterJSON = '';

leftFilterIcon.addEventListener('click', () => {
    leftPreFilterJSON = leftOriginalJSON;   // save snapshot
    leftFilter.style.display = 'block';
});

filterBtn.addEventListener('click', function () {
    try {
        const obj   = readFromPanel('left');
        const query = filterInput.value.trim();
        if (query === 'null') {
            leftOriginalJSON = 'null';
            input.style.display = 'block';
            input.value = 'null';
            return;
        }
        const filtered = {};
        Object.keys(obj).forEach(key => {
            if (key.toLowerCase().includes(query.toLowerCase()) ||
                JSON.stringify(obj[key]).toLowerCase().includes(query.toLowerCase()))
                filtered[key] = obj[key];
        });
        if (Object.keys(filtered).length === 0) {
            input.style.display = 'block';
            input.value = 'No match found';
            return;
        }
        leftOriginalJSON = JSON.stringify(filtered);
        renderIntoPanel('left', filtered, leftActiveMode);
    } catch (err) { input.value = err.message; }
});

// Cancel: hide filter bar AND restore original content
document.querySelector('.leftFilter .inputCancel').addEventListener('click', () => {
    leftFilter.style.display = 'none';
    filterInput.value = '';
    if (leftPreFilterJSON) {
        try {
            const obj = JSON.parse(leftPreFilterJSON);
            leftOriginalJSON = leftPreFilterJSON;
            renderIntoPanel('left', obj, leftActiveMode);
        } catch {
            input.value = leftPreFilterJSON;
            leftOriginalJSON = leftPreFilterJSON;
        }
        leftPreFilterJSON = '';
    }
});

// ============================================================
//  FILTER  –  RIGHT
// ============================================================
const rightFilterIcon  = document.getElementById('rightFilterIcon');
const rightBox         = document.querySelector('.rightFilter');
const rightFilterInput = document.getElementById('RightfilterInput');
const rightbtn         = document.getElementById('rightbtn');

let rightPreFilterJSON = '';

rightFilterIcon.addEventListener('click', () => {
    rightPreFilterJSON = rightOriginalJSON;   // save snapshot
    rightBox.style.display = 'block';
});

rightbtn.addEventListener('click', function () {
    try {
        const obj   = readFromPanel('right');
        const query = rightFilterInput.value.trim();
        if (query === 'null') {
            rightOriginalJSON = 'null';
            result.style.display = 'block';
            result.value = 'null';
            return;
        }
        const filtered = {};
        Object.keys(obj).forEach(key => {
            if (key.toLowerCase().includes(query.toLowerCase()) ||
                JSON.stringify(obj[key]).toLowerCase().includes(query.toLowerCase()))
                filtered[key] = obj[key];
        });
        if (Object.keys(filtered).length === 0) {
            result.style.display = 'block';
            result.value = 'No match found';
            return;
        }
        rightOriginalJSON = JSON.stringify(filtered);
        renderIntoPanel('right', filtered, rightActiveMode);
    } catch (err) { result.value = err.message; }
});

// Cancel: hide filter bar AND restore original content
document.querySelector('.rightFilter .inputCancel').addEventListener('click', () => {
    rightBox.style.display = 'none';
    rightFilterInput.value = '';
    if (rightPreFilterJSON) {
        try {
            const obj = JSON.parse(rightPreFilterJSON);
            rightOriginalJSON = rightPreFilterJSON;
            renderIntoPanel('right', obj, rightActiveMode);
        } catch {
            result.value = rightPreFilterJSON;
            rightOriginalJSON = rightPreFilterJSON;
        }
        rightPreFilterJSON = '';
    }
});

// ============================================================
//  SAVE  –  LEFT
// ============================================================
const saveBtn = document.getElementById('saveBtn');
saveBtn.addEventListener('click', function () {
    try {
        const blob = new Blob([JSON.stringify(JSON.parse(leftOriginalJSON), null, 2)], { type: 'application/json' });
        const a    = document.createElement('a');
        a.href     = URL.createObjectURL(blob);
        a.download = 'data.json';
        document.body.appendChild(a);
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (err) { alert(err.message); }
});

// ============================================================
//  SAVE  –  RIGHT
// ============================================================
const rightSaveBtn = document.getElementById('rightSaveBtn');
rightSaveBtn.addEventListener('click', function () {
    try {
        const blob = new Blob([JSON.stringify(JSON.parse(rightOriginalJSON), null, 2)], { type: 'application/json' });
        const a    = document.createElement('a');
        a.href     = URL.createObjectURL(blob);
        a.download = 'data.json';
        document.body.appendChild(a);
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (err) { alert(err.message); }
});

// ============================================================
//  COPY ICON  –  LEFT
// ============================================================
const copyBtn = document.getElementById('copyBtn');
copyBtn.addEventListener('click', function () {
    const text = leftActiveMode === 'table'
        ? JSON.stringify(JSON.parse(leftOriginalJSON), null, 2)
        : input.value;
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => alert('Copied')).catch(() => fallbackCopy(input));
    } else { fallbackCopy(input); }
});

// ============================================================
//  COPY ICON  –  RIGHT
// ============================================================
const copyBtnRight = document.getElementById('copyBtnRight');
copyBtnRight.addEventListener('click', function () {
    const text = rightActiveMode === 'table'
        ? JSON.stringify(JSON.parse(rightOriginalJSON), null, 2)
        : result.value;
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => alert('Copied')).catch(() => fallbackCopy(result));
    } else { fallbackCopy(result); }
});

function fallbackCopy(el) {
    el.select();
    document.execCommand('copy');
    alert('Copied');
}

// ============================================================
//  NEW DOCUMENT PANELS
// ============================================================
const newLeft  = document.getElementById('newLeft');
const newRight = document.getElementById('newRight');

let panel = [{ left: input.value, right: result.value }];
let currentIndex = 0;

function saveCurrent() {
    panel[currentIndex].left  = leftOriginalJSON;
    panel[currentIndex].right = rightOriginalJSON;
}
function loadPanel(index) {
    input.value       = panel[index].left;
    result.value      = panel[index].right;
    leftOriginalJSON  = panel[index].left;
    rightOriginalJSON = panel[index].right;
}

newLeft.addEventListener('click', function () {
    saveCurrent();
    panel.push({ left: '', right: panel[currentIndex].right });
    currentIndex = panel.length - 1;
    loadPanel(currentIndex);
});

newRight.addEventListener('click', function () {
    saveCurrent();
    panel.push({ left: panel[currentIndex].left, right: '' });
    currentIndex = panel.length - 1;
    loadPanel(currentIndex);
});

// ============================================================
//  SETTINGS DROPDOWN
// ============================================================
const settingBtn = document.getElementById('SettingBox');
const dropdown   = document.querySelector('.settings-features');

settingBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
});
document.addEventListener('click', () => { dropdown.style.display = 'none'; });

// ============================================================
//  THEME MODE
// ============================================================
function setThemeMode(mode) {
    if (mode === 'light')     { document.body.classList.add('light');  document.body.classList.remove('dark'); }
    else if (mode === 'dark') { document.body.classList.add('dark');   document.body.classList.remove('light'); }
    else                      { document.body.classList.remove('light', 'dark'); }
}

// ============================================================
//  THEME COLOR
// ============================================================
function setThemeColor(color) {
    const map = {
        green: ['#6aa84f', '#93c47d'],
        blue:  ['#3c78d8', '#6fa8dc'],
        red:   ['#cc0000', '#e06666'],
    };
    if (map[color]) {
        document.documentElement.style.setProperty('--primary',   map[color][0]);
        document.documentElement.style.setProperty('--secondary', map[color][1]);
    }
}

// ============================================================
//  SETTINGS OPTIONS CLICK
// ============================================================
document.querySelectorAll('#settingsDropdown p').forEach(option => {
    option.addEventListener('click', () => {
        const text = option.textContent.trim();
        if      (text === 'Light')            { setThemeMode('light');   localStorage.setItem('mode', 'light'); }
        else if (text === 'Dark')             { setThemeMode('dark');    localStorage.setItem('mode', 'dark'); }
        else if (text.includes('Default'))    { setThemeMode('default'); localStorage.setItem('mode', 'default'); }
        else if (text.includes('Green'))      { setThemeColor('green');  localStorage.setItem('color', 'green'); }
        else if (text === 'Blue')             { setThemeColor('blue');   localStorage.setItem('color', 'blue'); }
        else if (text === 'Red')              { setThemeColor('red');    localStorage.setItem('color', 'red'); }
        else if (text === 'Configure editor') { document.getElementById('configBox').style.display = 'block'; }
        dropdown.style.display = 'none';
    });
});

// ============================================================
//  CONFIG BOX
// ============================================================
const applyBtn    = document.getElementById('applyConfig');
const closeConfig = document.getElementById('closeConfig');
const config      = document.querySelector('.config-box');
const preview     = document.getElementById('previewBox');

applyBtn.addEventListener('click', function () {
    const fontSize   = document.getElementById('fontSizeInput').value + 'px';
    const indentType = document.querySelector("input[name='indentType']:checked").value;
    const indentSize = document.getElementById('indentSize').value;
    const escapeNL   = document.getElementById('escapeNewline').checked;
    const escapeUni  = document.getElementById('escapeUnicode').checked;

    input.style.fontSize  = fontSize;
    result.style.fontSize = fontSize;

    localStorage.setItem('fontSize',      fontSize);
    localStorage.setItem('indentType',    indentType);
    localStorage.setItem('indentSize',    indentSize);
    localStorage.setItem('escapeNewline', escapeNL);
    localStorage.setItem('escapeUnicode', escapeUni);
    config.style.display = 'none';
});

function updatePreview() {
    const sample     = { text: 'Preview', boolean: true, color: 'red', number: 4.0 };
    const indentType = document.querySelector("input[name='indentType']:checked").value;
    const indentSize = document.getElementById('indentSize').value;
    const space      = indentType === 'tabs' ? '\t' : ' '.repeat(Number(indentSize));
    preview.textContent = JSON.stringify(sample, null, space);
}

document.querySelectorAll('#configBox input').forEach(el => el.addEventListener('input', updatePreview));
updatePreview();

closeConfig.addEventListener('click', () => { config.style.display = 'none'; });

// ============================================================
//  LOAD SAVED SETTINGS  (runs on startup)
// ============================================================
function loadSettings() {
    const mode       = localStorage.getItem('mode');
    const color      = localStorage.getItem('color');
    const font       = localStorage.getItem('fontSize');
    const indentType = localStorage.getItem('indentType');
    const indentSize = localStorage.getItem('indentSize');

    if (mode)       setThemeMode(mode);
    if (color)      setThemeColor(color);
    if (font)       { input.style.fontSize = font; result.style.fontSize = font; }
    if (indentType) { const el = document.querySelector(`input[value="${indentType}"]`); if (el) el.checked = true; }
    if (indentSize) { document.getElementById('indentSize').value = indentSize; }
}

loadSettings();