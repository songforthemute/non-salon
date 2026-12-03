export type AccentColor = "sky" | "amber" | "violet" | "emerald" | "rose" | "slate";

export type DocumentKind = "doc" | "qa" | "resume";

export type TocHeading = {
	id: string;
	level: 2 | 3;
	text: string;
};

export type FollowUpItem = {
	id: string;
	question: string;
	hint?: string;
	hintHtml?: string;
	answerHtml?: string;
	answerText?: string;
	relatedDocId?: string;
};

export type InterviewQuestion = {
	id: string;
	question: string;
	answerHtml: string;
	answerText: string;
	followUps: FollowUpItem[];
};

export type StudyDocument = {
	id: string;
	title: string;
	keyword: string;
	category: string;
	parent: string | null;
	related: string[];
	tags: string[];
	type: DocumentKind;
	summary: string;
	sourcePath: string;
	bodyHtml: string;
	bodyText: string;
	toc: TocHeading[];
	questions: InterviewQuestion[];
};

export type CategoryMeta = {
	id: string;
	label: string;
	color: AccentColor;
	order: number;
};

export type MapNodeKind = "root" | "category" | "keyword";

export type MapNode = {
	id: string;
	kind: MapNodeKind;
	label: string;
	subtitle?: string;
	categoryId: string | null;
	color: AccentColor;
	x: number;
	y: number;
	depth: number;
	docId: string | null;
	docType?: DocumentKind;
	questionCount: number;
	childCount: number;
};

export type MapEdge = {
	id: string;
	source: string;
	target: string;
	kind: "tree" | "related";
};

export type GlossaryEntry = {
	id: string;
	term: string;
	fullName?: string;
	aliases: string[];
	category: string;
	definitionHtml: string;
	definitionText: string;
	relatedDocs: string[];
};

export type StudyBundle = {
	generatedAt: string;
	source: "fixtures" | "local" | "github";
	rootTitle: string;
	rootSubtitle: string;
	categories: CategoryMeta[];
	documents: StudyDocument[];
	glossary: GlossaryEntry[];
	nodes: MapNode[];
	edges: MapEdge[];
};
