"""
ConversaAI - NLP Service Module
Handles text cleaning/normalization, rule-based & heuristic intent classification,
domain topic extraction, and conversational context analysis.
Modular design allows seamless drop-in of transformer/scikit-learn classifiers.
"""

import re
import string
from typing import Dict, List, Any, Set, Tuple


class NLPService:
    """
    Modular Natural Language Processing Service for ConversaAI.
    """

    # Comprehensive dictionary of topic taxonomies with aliases and keywords
    TOPIC_TAXONOMY: Dict[str, List[str]] = {
        "Python": ["python", "pip", "py", "pytest", "django", "fastapi", "pydantic", "venv", "virtualenv"],
        "Flask": ["flask", "werkzeug", "jinja", "flask-cors", "blueprint", "gunicorn"],
        "NLP": ["nlp", "natural language processing", "tokenization", "stemming", "lemmatization", "spacy", "nltk", "corpus", "transformer", "bert", "embeddings", "sentiment analysis", "pos tagging"],
        "Machine Learning": ["machine learning", "ml", "scikit-learn", "sklearn", "regression", "classification", "clustering", "random forest", "svm", "dataset", "overfitting", "training model"],
        "Deep Learning": ["deep learning", "neural network", "pytorch", "tensorflow", "keras", "cnn", "rnn", "lstm", "backpropagation", "loss function", "optimizer"],
        "LLM": ["llm", "large language model", "prompt engineering", "few-shot", "zero-shot", "hallucination", "context window", "fine-tuning", "lora", "langchain", "llamaindex"],
        "RAG": ["rag", "retrieval augmented generation", "vector search", "vector database", "chromadb", "pinecone", "faiss", "qdrant", "weaviate", "chunking", "semantic search"],
        "Gemini": ["gemini", "google genai", "gemini-pro", "gemini-flash", "gemini-2.5", "gemini-2.0", "google ai"],
        "Data Engineering": ["data engineering", "spark", "hadoop", "kafka", "etl", "pipeline", "airflow", "partitioning", "parquet", "databricks", "dbt", "data warehouse", "lakehouse"],
        "SQL": ["sql", "postgres", "postgresql", "mysql", "sqlite", "queries", "database", "orm", "sqlalchemy", "foreign key", "join", "index", "schema"],
        "AWS": ["aws", "s3", "ec2", "lambda", "iam", "cloudwatch", "dynamodb", "ecs", "eks", "fargate", "cloud"],
        "JavaScript": ["javascript", "js", "typescript", "ts", "node", "npm", "async", "await", "promise", "dom", "es6", "vanilla js"],
        "HTML5": ["html", "html5", "semantic tag", "doctype", "dom tree", "canvas", "meta tag"],
        "CSS3": ["css", "css3", "flexbox", "grid", "glassmorphism", "responsive", "media query", "tailwind", "animations"],
        "Docker": ["docker", "dockerfile", "container", "image", "docker-compose", "volume", "port mapping"],
        "Kubernetes": ["kubernetes", "k8s", "pod", "deployment", "cluster", "ingress", "helm"],
        "API Architecture": ["rest api", "restful", "http", "crud", "endpoint", "graphql", "grpc", "webhook", "status code", "json"],
        "Algorithms": ["algorithm", "data structure", "binary tree", "graph", "dijkstra", "dynamic programming", "time complexity", "big o", "recursion", "sorting"],
        "DevOps": ["devops", "ci/cd", "github actions", "jenkins", "terraform", "monitoring", "deployment", "linux", "bash", "powershell"]
    }

    # Intent Detection Patterns
    INTENT_PATTERNS = [
        (
            "greeting",
            re.compile(r"^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening|day)|howdy|sup|hola)\b", re.IGNORECASE),
            [r"\bhow are you\b", r"\bnice to meet you\b", r"\bwho are you\b"]
        ),
        (
            "farewell",
            re.compile(r"^(bye|goodbye|see you|farewell|cya|take care|have a good (day|night))\b", re.IGNORECASE),
            [r"\btalk to you later\b", r"\bexit\b", r"\bquit\b"]
        ),
        (
            "coding_question",
            re.compile(r"(```|def\s+\w+|function\s+\w+|import\s+\w+|class\s+\w+|const\s+\w+|let\s+\w+|var\s+\w+|print\(|console\.log|select\s+.*\s+from)", re.IGNORECASE),
            [
                r"\b(write|create|build|implement|debug|fix|refactor|optimize)\s+(code|a function|a script|a class|an api|a program|a component)\b",
                r"\bhow to (code|implement|write|fix|debug|program)\b",
                r"\bsyntax error\b", r"\bexception\b", r"\bstack trace\b", r"\btraceback\b",
                r"\bcode example\b", r"\bsample code\b", r"\bsnippet\b"
            ]
        ),
        (
            "technical_question",
            re.compile(r"\b(architecture|framework|database|partitioning|scalability|concurrency|latency|throughput|microservice|cluster|tokenization|embedding|vector|retrieval|docker|kubernetes|aws|rest api)\b", re.IGNORECASE),
            [
                r"\bhow does .* work\b",
                r"\bexplain .* architecture\b",
                r"\bdifference between .* and .*\b",
                r"\bbest practices for\b",
                r"\bpros and cons of\b",
                r"\bhow to configure\b",
                r"\bwhy use\b"
            ]
        ),
        (
            "question",
            re.compile(r"^(what|why|how|when|where|who|which|can you|could you|is it|does|do you|explain|tell me)\b", re.IGNORECASE),
            [r"\?$"]
        ),
        (
            "general_information",
            re.compile(r"\b(summarize|list|overview|history of|definition of|concept of|brainstorm|ideas for)\b", re.IGNORECASE),
            []
        )
    ]

    # Stopwords for keyword extraction
    STOPWORDS: Set[str] = {
        "a", "an", "the", "and", "or", "but", "if", "because", "as", "what", "which",
        "this", "that", "these", "those", "then", "just", "so", "than", "such", "both",
        "through", "about", "for", "is", "of", "while", "during", "to", "from", "in",
        "out", "on", "off", "again", "further", "then", "once", "here", "there", "when",
        "where", "why", "how", "all", "any", "both", "each", "few", "more", "most",
        "other", "some", "such", "no", "nor", "not", "only", "own", "same", "so",
        "than", "too", "very", "can", "will", "just", "should", "now", "i", "me",
        "my", "myself", "we", "our", "ours", "you", "your", "yours", "he", "him",
        "his", "she", "her", "hers", "it", "its", "they", "them", "their", "please",
        "tell", "explain", "help", "want", "know", "like", "give"
    }

    @classmethod
    def normalize_text(cls, text: str) -> str:
        """
        Cleans and normalizes raw text input.
        - Strips redundant whitespaces and null bytes
        - Normalizes smart quotes and fancy dashes
        - Enforces length safety
        """
        if not text:
            return ""

        # Normalize unicode quotes and dashes
        cleaned = text.replace("“", '"').replace("”", '"').replace("‘", "'").replace("’", "'")
        cleaned = cleaned.replace("—", "-").replace("–", "-")
        cleaned = cleaned.replace("\x00", "")

        # Normalize redundant whitespaces while keeping newlines for code blocks
        lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.split("\n")]
        cleaned = "\n".join(lines)
        cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)

        return cleaned.strip()

    @classmethod
    def detect_intent(cls, text: str) -> Tuple[str, float]:
        """
        Detects user conversational intent using hierarchical regex & pattern scoring.
        Returns: (intent_name, confidence_score)
        """
        if not text:
            return "unknown", 0.0

        normalized = text.strip()
        lower_text = normalized.lower()

        # Check for explicit code markers first
        if "```" in normalized or "def " in normalized or "function(" in normalized:
            return "coding_question", 0.95

        for intent, primary_regex, secondary_patterns in cls.INTENT_PATTERNS:
            # Check primary regex match
            if primary_regex.search(lower_text):
                return intent, 0.90

            # Check secondary regex patterns
            for pattern in secondary_patterns:
                if re.search(pattern, lower_text, re.IGNORECASE):
                    return intent, 0.85

        # Fallback question detection if ends with question mark
        if lower_text.endswith("?"):
            return "question", 0.75

        # Fallback based on sentence length
        if len(lower_text.split()) <= 3:
            return "general_information", 0.60

        return "unknown", 0.50

    @classmethod
    def extract_topics(cls, text: str) -> List[str]:
        """
        Extracts matched technical domain topics based on taxonomy matches.
        """
        if not text:
            return ["AI"]

        lower_text = f" {text.lower()} "
        matched_topics: List[str] = []

        for topic_name, keywords in cls.TOPIC_TAXONOMY.items():
            for kw in keywords:
                # Use word boundary search for clean matching
                pattern = r"(^|\W)" + re.escape(kw) + r"(\W|$)"
                if re.search(pattern, lower_text):
                    if topic_name not in matched_topics:
                        matched_topics.append(topic_name)
                    break

        # Fallback default if no explicit topic matched
        if not matched_topics:
            if any(term in lower_text for term in ["ai", "bot", "assistant", "model", "smart"]):
                matched_topics.append("AI")
            else:
                matched_topics.append("General Tech")

        return matched_topics

    @classmethod
    def extract_keywords(cls, text: str, max_keywords: int = 5) -> List[str]:
        """
        Extracts key informative words from the user message.
        """
        if not text:
            return []

        words = re.findall(r"\b[a-zA-Z0-9_\-\.]{3,}\b", text.lower())
        filtered = [w for w in words if w not in cls.STOPWORDS and not w.isdigit()]

        # Count frequency
        freq: Dict[str, int] = {}
        for w in filtered:
            freq[w] = freq.get(w, 0) + 1

        sorted_keywords = sorted(freq.keys(), key=lambda k: freq[k], reverse=True)
        return sorted_keywords[:max_keywords]

    @classmethod
    def process(cls, text: str) -> Dict[str, Any]:
        """
        Executes the complete NLP analysis pipeline on input text.
        """
        normalized_text = cls.normalize_text(text)
        intent, confidence = cls.detect_intent(normalized_text)
        topics = cls.extract_topics(normalized_text)
        keywords = cls.extract_keywords(normalized_text)

        words = normalized_text.split()
        char_count = len(normalized_text)
        word_count = len(words)
        estimated_tokens = int(max(char_count / 4.0, word_count * 1.33, 1)) if normalized_text else 0

        return {
            "normalized_text": normalized_text,
            "intent": intent,
            "intent_confidence": confidence,
            "topics": topics,
            "keywords": keywords,
            "char_count": char_count,
            "word_count": word_count,
            "estimated_tokens": estimated_tokens
        }


# Singleton instance for direct service reuse
nlp_service = NLPService()
