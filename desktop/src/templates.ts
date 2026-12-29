import { loadDocument, saveDocument, type OpenDocument } from "./documents";
import {
    DOCUMENT_TEMPLATES,
    type DocumentTemplate,
} from "./templateCatalog";

export { DOCUMENT_TEMPLATES, type DocumentTemplate };

/**
 * Fetch a template's Markdown source from the bundled templates/ directory.
 */
export async function fetchTemplateMarkdown(
    template: DocumentTemplate,
): Promise<string> {
    const response = await fetch(`/templates/${template.file}`);
    if (!response.ok) {
        throw new Error(`Unable to load template "${template.label}".`);
    }
    return response.text();
}

/**
 * Copy a template file into the user's ~/.butterflight/ data folder and
 * return the newly created document ready for editing.
 */
export async function createDocumentFromTemplate(
    template: DocumentTemplate,
): Promise<OpenDocument> {
    const content = await fetchTemplateMarkdown(template);
    const documentId = await saveDocument(null, template.defaultTitle, content);
    return loadDocument(documentId);
}
