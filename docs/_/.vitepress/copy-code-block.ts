/** Markdown code fences are static HTML. Create feedback only for an activated button. */
export async function copyCodeBlock(button: HTMLButtonElement, write: () => Promise<void>, timers: WeakMap<HTMLButtonElement, number>) {
    if (button.getAttribute('aria-busy') === 'true') return;
    const block = button.parentElement!;
    let status = block.querySelector<HTMLElement>(':scope > .docs-code-copy-status');
    if (!status) {
        status = document.createElement('span');
        status.className = 'docs-code-copy-status';
        status.setAttribute('role', 'status');
        block.appendChild(status);
    }
    window.clearTimeout(timers.get(button));
    button.classList.remove('copied');
    button.setAttribute('aria-busy', 'true');
    status.textContent = '正在复制…';
    try {
        await write();
        if (!button.isConnected) return;
        status.textContent = '已复制';
        button.classList.add('copied');
        timers.set(button, window.setTimeout(() => {
            status.textContent = '';
            button.classList.remove('copied');
            timers.delete(button);
        }, 2000));
    } catch {
        status.textContent = '复制失败，请重试';
    } finally {
        button.setAttribute('aria-busy', 'false');
    }
}
