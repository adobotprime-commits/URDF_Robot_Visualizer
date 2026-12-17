export async function loadOverlay(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('HTTP error, status: ${response.status}');

        const html = await response.text();
        const container = document.getElementById('ui-overlay');
        container.innerHTML = html;


    } catch (err) {
        console.error('Failed to load overlay:', err);
    }
}
