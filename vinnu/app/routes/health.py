"""
ConversaAI - Health and Status Route
"""

from flask import Blueprint, jsonify
from app.services import gemini_service, conversation_service

health_bp = Blueprint("health", __name__)


@health_bp.route("/health", methods=["GET"])
def health_check():
    """
    Health check endpoint reporting API status, active model, and session count.
    """
    is_gemini_ready = gemini_service.is_configured()
    stats = conversation_service.list_conversations()

    return jsonify({
        "status": "healthy",
        "gemini": "connected" if is_gemini_ready else "unconfigured",
        "model": gemini_service.get_model_name(),
        "version": "1.0.0",
        "active_conversations": len(stats)
    }), 200
