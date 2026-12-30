export type DefaultDocument = {
    id: string;
    title: string;
    file: string;
};

export const DEFAULT_DOCUMENTS: DefaultDocument[] = [
    {
        id: "welcome-to-butterflight",
        title: "Welcome to Butterflight",
        file: "welcome-to-butterflight.md",
    },
    {
        id: "markdown-guide",
        title: "Markdown Quick Reference",
        file: "markdown-guide.md",
    },
    {
        id: "weekend-trip-plan",
        title: "Sample Note: Weekend Trip Plan",
        file: "weekend-trip-plan.md",
    },
];
