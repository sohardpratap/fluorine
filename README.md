# fluorine

Build a Natural-Looking AI Document Chatbot (GPT Wrapper)



Build a complete, functional AI chatbot web application that provides the experience of a RAG-based document intelligence system. For this version, implement it as a lightweight GPT wrapper using an LLM API rather than building a full-fledged RAG pipeline.



The application should allow users to upload documents, ask questions about their contents, and receive AI-generated answers grounded in the uploaded information.



1. Core Functionality



Document Upload and Processing



- Support PDF, DOCX, and TXT formats.

- Support drag-and-drop and traditional file selection.

- Set a strict initial upload limit of 1,000 words.

- Extract readable text from uploaded documents.

- Display document name, file type, word count, and upload status.

- Reject documents exceeding 1,000 words.

- Allow users to remove and replace uploaded documents.

- Maintain document context throughout the active chat session.



AI Chat Interface



- Allow users to ask questions based on uploaded documents.

- Pass extracted document text as context to the selected LLM.

- Prioritize document content over general model knowledge.

- If information is unavailable in the document, explicitly communicate that instead of hallucinating.

- Support contextual follow-up questions.

- Include streaming responses, typing indicators, timestamps, and chat history.

- Support Markdown formatting.

- Include copy, regenerate, clear conversation, and new chat actions.



Do not implement actual vector databases, embeddings, semantic search, chunking pipelines, or advanced RAG infrastructure. This is a lightweight GPT wrapper.



2. Custom AI Model and API Configuration



Allow users to configure their own AI provider and API key.



Include:



- API key input.

- Provider selection (OpenAI initially).

- Model selection.

- API connection testing.

- Save and update API configuration.

- Clear API configuration.



Security:



- Never expose API keys in frontend code, browser storage, URLs, or logs.

- Store credentials securely using server-side encrypted storage or environment secrets.

- Route all LLM requests through a secure backend.

- Never hardcode API keys.

- Handle invalid keys, insufficient credits, rate limits, and connection errors.



Users must be able to use their own API keys without relying on a shared application API key.



3. UI/UX and Visual Direction



The website must look like a professionally designed SaaS product created by an experienced human product designer, not a generic AI-generated website.



Design principles:



- Minimal, sophisticated, modern SaaS aesthetic.

- Natural typography and balanced spacing.

- Consistent design system.

- Subtle shadows and borders.

- Restrained animations.

- Thoughtful loading, error, and empty states.

- Fully responsive desktop, tablet, and mobile layouts.



Avoid excessive gradients, glassmorphism, oversized headings, unnecessary rounded cards, generic AI illustrations, and repetitive sections.



4. Application Layout



Main Dashboard



- Application logo and navigation sidebar.

- New Chat button.

- Recent conversations.

- Document management section.

- Settings and API configuration.



Chat Workspace



- Central conversation area.

- Document upload panel.

- Uploaded document indicators.

- Chat input fixed near the bottom.

- Attachment controls and send button.

- Clear distinction between user and AI messages.



Settings



- AI provider configuration.

- API key management.

- Model selection.

- Connection testing.

- Application preferences.



5. Authentication — Explicitly Excluded



Do not implement authentication in this version.



- No login page.

- No signup page.

- No user accounts.

- No authentication middleware.

- No protected routes.

- No user profile or logout functionality.



When someone opens the website, take them directly to the main chatbot dashboard.



Keep the architecture modular so authentication can be introduced in a future version without rebuilding the application.



6. Technical Implementation



- Frontend: React + TypeScript.

- Styling: Tailwind CSS.

- UI components: shadcn/ui where appropriate.

- Backend: Supabase or equivalent secure backend.

- Database: PostgreSQL.

- Document extraction: Appropriate PDF, DOCX, and TXT parsing libraries.

- AI integration: Server-side API calls to the selected LLM provider.



Separate document processing, AI integration, chat management, and settings logic into reusable modules.



Since authentication is excluded, use an appropriate session or anonymous application context for temporary chat management. Do not expose secrets to the client.



7. Functional Requirements



Do not create a frontend-only prototype.



Every visible button and interaction must work.



Ensure:



- Documents are genuinely parsed.

- The 1,000-word limit is enforced on the backend.

- Document text is actually passed to the LLM.

- Follow-up questions retain context.

- API keys are handled securely.

- Chat history persists appropriately without requiring accounts.

- Errors are handled gracefully.

- The application works on desktop and mobile.



8. Final Quality Expectations



Build the complete application in one implementation pass.



Prioritize functional correctness over decorative features.



Test the following workflow:



1. Open the website and land directly on the dashboard.

2. Configure a custom API key.

3. Test the API connection.

4. Upload a PDF, DOCX, or TXT file.

5. Verify the 1,000-word restriction.

6. Ask questions about the uploaded document.

7. Receive context-aware answers.

8. Ask follow-up questions.

9. Start a new conversation.

10. Verify that API configuration and chat persistence work as intended.

11. Test invalid API keys and oversized documents.



Make sensible product and design decisions independently wherever implementation details are unspecified.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ba5c65cd-499c-4f34-b969-a3f5b75d8942).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
