export function extractURDFBlocks(urdfXml) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(urdfXml, "application/xml");
    //console.log(xmlDoc.urdfXml);
    const parserError = xmlDoc.querySelector("parsererror");
    if (parserError) {
        throw new Error("Invalid URDF XML: " + parserError.textContent);
    }

    const serializer = new XMLSerializer();

    //Extract <link> elements

    const links = Array.from(xmlDoc.querySelectorAll("robot > link"));
    const linkBlocks = links.map((el) => serializer.serializeToString(el));

    const joints = Array.from(xmlDoc.querySelectorAll("robot > joint"));
    const jointBlocks = links.map((el) => serializer.serializeToString(el));

    return {
        links,
        joints
    }
}

export function getNestedAttribute(item, attribute, scope = null) {
    if (scope == null)
        return item?.getAttribute(attribute);
    var scope_str = ":scope";
    for (const stage of scope) {
        scope_str += " > " + stage;
    }
    //console.log(typeof item, item);
    return (item?.querySelector(scope_str)?.getAttribute(attribute) ?? null);
}
