"""
ConversaAI - Chat API Routes
Handles chat messages, conversation persistence, title renaming, and AI interactions.
"""

import logging
from flask import Blueprint, request, jsonify
from app.services import nlp_service, gemini_service, conversation_service
from app.models.chat_models import ChatRequest, RenameRequest
from app.utils.helpers import get_iso_timestamp, create_error_response

logger = logging.getLogger("ConversaAI.ChatRoutes")
chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/chat", methods=["POST"])
def post_chat():
    """
    Main chat endpoint:
    1. Validates request payload
    2. Runs NLP text normalization, intent classification, topic extraction
    3. Retrieves or instantiates conversation history
    4. Calls Gemini service for intelligent conversational response
    5. Stores user and assistant turns
    6. Returns structured response with NLP context
    """
    try:
        raw_data = request.get_json(silent=True)
        if not raw_data or not isinstance(raw_data, dict):
            return create_error_response("Invalid JSON payload provided.", 400)

        # Validate with Pydantic / Model validator
        try:
            chat_req = ChatRequest.model_validate(raw_data) if hasattr(ChatRequest, "model_validate") else ChatRequest(**raw_data)
        except Exception as val_err:
            return create_error_response(str(val_err), 400)

        raw_message = chat_req.message
        conversation_id = chat_req.conversation_id

        # 1. NLP Processing Pipeline
        nlp_result = nlp_service.process(raw_message)
        normalized_message = nlp_result["normalized_text"]
        detected_intent = nlp_result["intent"]
        detected_topics = nlp_result["topics"]

        # 2. Conversation Container
        conv = conversation_service.get_or_create_conversation(conversation_id)
        active_cid = conv["id"]

        # 3. Retrieve formatted history before appending current turn
        history = conversation_service.get_history_for_gemini(active_cid, limit=16)

        # 4. Save User Message
        conversation_service.add_message(
            conversation_id=active_cid,
            role="user",
            content=normalized_message,
            intent=detected_intent,
            topics=detected_topics
        )

        # 5. Generate Gemini Response
        ai_response_text = gemini_service.generate_chat_response(
            current_message=normalized_message,
            conversation_history=history,
            nlp_context=nlp_result
        )

        # 6. Save Assistant Response
        conversation_service.add_message(
            conversation_id=active_cid,
            role="assistant",
            content=ai_response_text,
            intent=detected_intent,
            topics=detected_topics
        )

        # 7. Collect updated stats
        stats = conversation_service.get_statistics(active_cid)
        stats.update({
            "intent": detected_intent,
            "confidence": nlp_result["intent_confidence"],
            "topics": detected_topics,
            "estimated_tokens": nlp_result["estimated_tokens"],
            "model": gemini_service.get_model_name()
        })

        return jsonify({
            "response": ai_response_text,
            "conversation_id": active_cid,
            "intent": detected_intent,
            "topics": detected_topics,
            "timestamp": get_iso_timestamp(),
            "stats": stats,
            "nlp_analysis": nlp_result
        }), 200

    except Exception as e:
        logger.error(f"Error in /api/chat: {e}", exc_info=True)
        return create_error_response("Something went wrong while processing your request. Please try again.", 500)


@chat_bp.route("/chat/regenerate", methods=["POST"])
def regenerate_chat():
    """
    Regenerates the last AI response for the specified conversation.
    """
    try:
        raw_data = request.get_json(silent=True) or {}
        conversation_id = raw_data.get("conversation_id", "").strip()

        if not conversation_id:
            return create_error_response("conversation_id is required for regeneration.", 400)

        conv = conversation_service.get_conversation(conversation_id)
        if not conv or not conv.get("messages"):
            return create_error_response("Conversation not found or has no messages.", 404)

        # Pop the last assistant message
        conversation_service.pop_last_assistant_message(conversation_id)

        # Get the last user message
        messages = conv.get("messages", [])
        last_user_msg = None
        for m in reversed(messages):
            if m.get("role") == "user":
                last_user_msg = m
                break

        if not last_user_msg:
            return create_error_response("No user message found to regenerate for.", 400)

        # Re-run NLP analysis
        nlp_result = nlp_service.process(last_user_msg["content"])
        history = conversation_service.get_history_for_gemini(conversation_id, limit=16)

        # Exclude the last message from history as it will be current_message
        if history and history[-1]["role"] == "user":
            history = history[:-1]

        # Call Gemini
        ai_response_text = gemini_service.generate_chat_response(
            current_message=last_user_msg["content"],
            conversation_history=history,
            nlp_context=nlp_result
        )

        # Add regenerated response
        conversation_service.add_message(
            conversation_id=conversation_id,
            role="assistant",
            content=ai_response_text,
            intent=nlp_result["intent"],
            topics=nlp_result["topics"]
        )

        stats = conversation_service.get_statistics(conversation_id)
        stats.update({
            "intent": nlp_result["intent"],
            "topics": nlp_result["topics"],
            "model": gemini_service.get_model_name()
        })

        return jsonify({
            "response": ai_response_text,
            "conversation_id": conversation_id,
            "intent": nlp_result["intent"],
            "topics": nlp_result["topics"],
            "timestamp": get_iso_timestamp(),
            "stats": stats
        }), 200

    except Exception as e:
        logger.error(f"Error in /api/chat/regenerate: {e}", exc_info=True)
        return create_error_response("Failed to regenerate response. Please try again.", 500)


@chat_bp.route("/conversations", methods=["GET"])
def list_conversations():
    """Returns a list of all active conversations."""
    conversations = conversation_service.list_conversations()
    return jsonify({"conversations": conversations}), 200


@chat_bp.route("/conversations", methods=["POST"])
def create_conversation():
    """Creates a new conversation container."""
    data = request.get_json(silent=True) or {}
    title = data.get("title", "New Conversation")
    conv = conversation_service.create_conversation(title=title)
    return jsonify({
        "status": "success",
        "conversation": conv
    }), 201


@chat_bp.route("/conversations/<conversation_id>", methods=["GET"])
def get_conversation(conversation_id: str):
    """Retrieves full conversation details and messages."""
    conv = conversation_service.get_conversation(conversation_id)
    if not conv:
        return create_error_response("Conversation not found.", 404)
    stats = conversation_service.get_statistics(conversation_id)
    return jsonify({
        "conversation": conv,
        "stats": stats
    }), 200


@chat_bp.route("/conversations/<conversation_id>", methods=["PUT"])
def rename_conversation(conversation_id: str):
    """Renames an existing conversation."""
    data = request.get_json(silent=True) or {}
    new_title = data.get("title", "").strip()
    if not new_title:
        return create_error_response("Title cannot be empty.", 400)

    success = conversation_service.update_title(conversation_id, new_title)
    if not success:
        return create_error_response("Conversation not found.", 404)

    return jsonify({
        "status": "success",
        "conversation_id": conversation_id,
        "title": new_title
    }), 200


@chat_bp.route("/conversations/<conversation_id>", methods=["DELETE"])
def delete_conversation(conversation_id: str):
    """Deletes a conversation."""
    success = conversation_service.delete_conversation(conversation_id)
    if not success:
        return create_error_response("Conversation not found.", 404)

    return jsonify({
        "status": "success",
        "message": f"Conversation {conversation_id} deleted."
    }), 200
