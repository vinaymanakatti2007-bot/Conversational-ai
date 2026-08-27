"""
ConversaAI - Conversation Service
Thread-safe in-memory conversation memory manager.
Designed with a clean interface for seamless future persistence with Redis or PostgreSQL.
"""

import threading
from typing import Dict, List, Optional, Any
from datetime import datetime, timezone
import uuid


class ConversationService:
    """
    Manages multi-turn conversation sessions and message history.
    """

    def __init__(self):
        self._lock = threading.Lock()
        # Structure:
        # {
        #   conversation_id: {
        #       "id": str,
        #       "title": str,
        #       "created_at": str (ISO),
        #       "updated_at": str (ISO),
        #       "messages": [
        #           {
        #               "id": str,
        #               "role": "user" | "assistant",
        #               "content": str,
        #               "timestamp": str (ISO),
        #               "intent": Optional[str],
        #               "topics": Optional[List[str]]
        #           }
        #       ]
        #   }
        # }
        self._conversations: Dict[str, Dict[str, Any]] = {}

    def _get_utc_now(self) -> str:
        return datetime.now(timezone.utc).isoformat()

    def create_conversation(self, title: Optional[str] = None, conversation_id: Optional[str] = None) -> Dict[str, Any]:
        """Creates a new conversation container."""
        with self._lock:
            cid = conversation_id.strip() if (conversation_id and conversation_id.strip()) else str(uuid.uuid4())
            now = self._get_utc_now()
            conv_data = {
                "id": cid,
                "title": title or "New Conversation",
                "created_at": now,
                "updated_at": now,
                "messages": []
            }
            self._conversations[cid] = conv_data
            return conv_data

    def get_or_create_conversation(self, conversation_id: Optional[str] = None) -> Dict[str, Any]:
        """Gets an existing conversation or creates a new one."""
        with self._lock:
            if conversation_id and conversation_id in self._conversations:
                return self._conversations[conversation_id]
            
            # Create fresh
            cid = conversation_id.strip() if (conversation_id and conversation_id.strip()) else str(uuid.uuid4())
            now = self._get_utc_now()
            conv_data = {
                "id": cid,
                "title": "New Conversation",
                "created_at": now,
                "updated_at": now,
                "messages": []
            }
            self._conversations[cid] = conv_data
            return conv_data

    def get_conversation(self, conversation_id: str) -> Optional[Dict[str, Any]]:
        """Fetches conversation object or None if not found."""
        with self._lock:
            return self._conversations.get(conversation_id)

    def list_conversations(self) -> List[Dict[str, Any]]:
        """Returns a list of conversation summaries sorted by updated_at desc."""
        with self._lock:
            summaries = []
            for cid, data in self._conversations.items():
                messages = data.get("messages", [])
                last_message = messages[-1]["content"] if messages else "No messages yet"
                summaries.append({
                    "id": cid,
                    "title": data.get("title", "Untitled Conversation"),
                    "created_at": data.get("created_at"),
                    "updated_at": data.get("updated_at"),
                    "message_count": len(messages),
                    "preview": last_message[:80] + ("..." if len(last_message) > 80 else "")
                })

            # Sort most recently updated first
            return sorted(summaries, key=lambda x: x.get("updated_at", ""), reverse=True)

    def add_message(
        self,
        conversation_id: str,
        role: str,
        content: str,
        intent: Optional[str] = None,
        topics: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Appends a message to conversation history and auto-updates title if it's the first message.
        """
        with self._lock:
            if conversation_id not in self._conversations:
                self._conversations[conversation_id] = {
                    "id": conversation_id,
                    "title": "New Conversation",
                    "created_at": self._get_utc_now(),
                    "updated_at": self._get_utc_now(),
                    "messages": []
                }

            conv = self._conversations[conversation_id]
            now = self._get_utc_now()
            msg_id = str(uuid.uuid4())

            message_entry = {
                "id": msg_id,
                "role": role,
                "content": content,
                "timestamp": now,
                "intent": intent,
                "topics": topics or []
            }

            conv["messages"].append(message_entry)
            conv["updated_at"] = now

            # Auto-title generation from the first user message
            if role == "user" and len(conv["messages"]) <= 2 and (conv["title"] == "New Conversation" or not conv["title"]):
                clean_title = content.strip().replace("\n", " ")
                if len(clean_title) > 36:
                    clean_title = clean_title[:33] + "..."
                conv["title"] = clean_title

            return message_entry

    def get_history_for_gemini(self, conversation_id: str, limit: int = 20) -> List[Dict[str, str]]:
        """
        Returns message history formatted for Gemini SDK multi-turn content.
        Maps 'user' -> 'user' and 'assistant' -> 'model'.
        """
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv or not conv.get("messages"):
                return []

            messages = conv["messages"]
            if limit and len(messages) > limit:
                messages = messages[-limit:]

            formatted = []
            for msg in messages:
                role = "user" if msg["role"] == "user" else "model"
                formatted.append({
                    "role": role,
                    "parts": [{"text": msg["content"]}]
                })
            return formatted

    def pop_last_assistant_message(self, conversation_id: str) -> Optional[Dict[str, Any]]:
        """Removes the last assistant message if regenerating."""
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if conv and conv.get("messages") and conv["messages"][-1]["role"] == "assistant":
                removed = conv["messages"].pop()
                conv["updated_at"] = self._get_utc_now()
                return removed
            return None

    def update_title(self, conversation_id: str, new_title: str) -> bool:
        """Updates the custom title of a conversation."""
        with self._lock:
            if conversation_id in self._conversations:
                self._conversations[conversation_id]["title"] = new_title.strip()[:100]
                self._conversations[conversation_id]["updated_at"] = self._get_utc_now()
                return True
            return False

    def delete_conversation(self, conversation_id: str) -> bool:
        """Deletes a conversation by ID."""
        with self._lock:
            if conversation_id in self._conversations:
                del self._conversations[conversation_id]
                return True
            return False

    def get_statistics(self, conversation_id: str) -> Dict[str, Any]:
        """Calculates conversation statistics."""
        with self._lock:
            conv = self._conversations.get(conversation_id)
            if not conv:
                return {
                    "total_messages": 0,
                    "user_messages": 0,
                    "ai_messages": 0,
                    "total_characters": 0
                }

            messages = conv.get("messages", [])
            user_count = sum(1 for m in messages if m.get("role") == "user")
            ai_count = sum(1 for m in messages if m.get("role") == "assistant")
            char_count = sum(len(m.get("content", "")) for m in messages)

            return {
                "total_messages": len(messages),
                "user_messages": user_count,
                "ai_messages": ai_count,
                "total_characters": char_count
            }

    def clear_all(self):
        """Clears all conversations in memory."""
        with self._lock:
            self._conversations.clear()


# Singleton instance
conversation_service = ConversationService()
