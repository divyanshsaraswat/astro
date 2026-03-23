const commandInput = document.getElementById('command-input');
const resultsContainer = document.getElementById('results');
const stepsLog = document.getElementById('steps-log');
const loader = document.getElementById('loader');
const sidebar = document.getElementById('sidebar');

let isSidebarOpen = false;

function openSidebar() {
    if (!isSidebarOpen) {
        sidebar.classList.remove('hidden');
        isSidebarOpen = true;
    }
}

commandInput.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
        const command = commandInput.value.trim();
        if (!command) return;

        // Visual Feedback
        resultsContainer.classList.add('hidden');
        loader.classList.remove('hidden');
        openSidebar();

        try {
            const response = await window.electronAPI.processCommand(command);
            
            // ALWAYS hide loader when command processing returns
            loader.classList.add('hidden');

            if (response.success) {
                if (response.result && !response.result.error) {
                    renderResults(response.result);
                } else if (response.result && response.result.error) {
                    renderError(response.result.error);
                }
            } else {
                renderError(response.error || "An unknown error occurred.");
            }
        } catch (err) {
            loader.classList.add('hidden');
            renderError("Communication error with backend.");
        }
    } else if (e.key === 'Escape') {
        window.electronAPI.closeWindow();
    }
});

function renderResults(result) {
    resultsContainer.innerHTML = '';
    resultsContainer.classList.remove('hidden');

    if (Array.isArray(result)) {
        if (result.length === 0) {
            resultsContainer.innerHTML = '<div class="result-item"><div class="result-name">No files found.</div></div>';
            return;
        }

        result.forEach(file => {
            const div = document.createElement('div');
            div.className = 'result-item';
            div.innerHTML = `
                <div class="result-name">○ ${file.name}</div>
                <div class="result-path">${file.path}</div>
            `;
            div.onclick = () => window.electronAPI.processCommand(`open ${file.path}`);
            resultsContainer.appendChild(div);
        });
    } else if (result.success) {
        resultsContainer.innerHTML = `<div class="result-item success"><div class="result-name">● Action completed successfully.</div></div>`;
    }
}

function renderError(message) {
    resultsContainer.innerHTML = `<div class="result-item error"><div class="result-name">✕ ${message}</div></div>`;
    resultsContainer.classList.remove('hidden');
}

function renderStep(data) {
    const { type, message } = data;
    const stepDiv = document.createElement('div');
    stepDiv.className = `step-container ${type}`;
    
    let icon = '○';
    if (type === 'thought') icon = '◆';
    if (type === 'intent') icon = '◇';
    if (type === 'action') icon = '□';
    if (type === 'success') icon = '●';
    if (type === 'error') icon = '✕';

    if (type === 'thought') {
        stepDiv.innerHTML = `
            <details open>
                <summary><span class="step-icon">${icon}</span>Details</summary>
                <div class="step-content">${message}</div>
            </details>
        `;
    } else {
        stepDiv.innerHTML = `<span class="step-icon">${icon}</span> ${message}`;
    }

    stepsLog.appendChild(stepDiv);
    stepsLog.scrollTop = stepsLog.scrollHeight;

    // Side-bar emerging logic: ensure it's open if a step is logged
    openSidebar();
}

window.electronAPI.onStatusUpdate((data) => {
    // If we receive a success or error finish status, hide the loader just in case
    if (data.type === 'success' || data.type === 'error') {
        loader.classList.add('hidden');
    }
    renderStep(data);
});
