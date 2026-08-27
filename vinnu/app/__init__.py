"""
ConversaAI - Application Factory
Initializes Flask app, CORS, route blueprints, and static frontend bindings.
"""

import os
import logging
from flask import Flask, send_from_directory, render_template
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure root logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("ConversaAI")


def create_app(test_config=None) -> Flask:
    """
    Application factory pattern to construct and configure the ConversaAI Flask app.
    """
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    frontend_dir = os.path.join(base_dir, "frontend")

    app = Flask(
        __name__,
        static_folder=frontend_dir,
        static_url_path="",
        template_folder=frontend_dir
    )

    # Secret key configuration
    app.secret_key = os.getenv("FLASK_SECRET_KEY", "conversa-ai-production-key-seed")

    # Enable CORS
    try:
        from flask_cors import CORS
        CORS(app, resources={r"/api/*": {"origins": "*"}})
    except ImportError:
        logger.warning("flask_cors not installed. Running without explicit CORS headers.")

    if test_config:
        app.config.update(test_config)

    # Register Blueprints
    from app.routes.chat import chat_bp
    from app.routes.health import health_bp

    app.register_blueprint(chat_bp, url_prefix="/api")
    app.register_blueprint(health_bp, url_prefix="/api")

    # Serve Frontend Single-Page Interface
    @app.route("/")
    def index():
        return send_from_directory(frontend_dir, "index.html")

    # Catch-all for frontend static files
    @app.route("/<path:path>")
    def static_files(path):
        target_path = os.path.join(frontend_dir, path)
        if os.path.exists(target_path):
            return send_from_directory(frontend_dir, path)
        return send_from_directory(frontend_dir, "index.html")

    logger.info("ConversaAI Flask application initialized successfully.")
    return app
