export async function getFileText(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('HTTP error: ${response.status}');

    const text = await response.text();
    return text;
}
