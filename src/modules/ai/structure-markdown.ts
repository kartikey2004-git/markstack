import { AIService } from "./gemini-service";

let client: AIService | undefined;

function getAIClient(): AIService {
  client ??= new AIService();
  return client;
}

export async function structureMarkdown(markdown: string): Promise<string> {
  if (!markdown || markdown.trim().length === 0) {
    throw new Error("Markdown content cannot be empty");
  }

  return getAIClient().structureMarkdown(markdown);
}
