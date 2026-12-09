import { queryOptions } from "@tanstack/react-query";
import { getConversation, listConversations } from "./chat.functions";
import { getApiConfig } from "./settings.functions";

export const conversationsQuery = () =>
  queryOptions({ queryKey: ["conversations"], queryFn: () => listConversations() });
export const conversationQuery = (id: string) =>
  queryOptions({ queryKey: ["conversation", id], queryFn: () => getConversation({ data: { id } }) });
export const apiConfigQuery = () => queryOptions({ queryKey: ["api-config"], queryFn: () => getApiConfig() });
