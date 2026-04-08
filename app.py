from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
import cohere
import pdfkit
import markdown
import config
import os
import sqlite3
import uuid
from datetime import datetime
import json
import google.generativeai as genai
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
CORS(app)

# Auth / signing
app.config['SECRET_KEY'] = os.environ.get('FLASK_SECRET_KEY', 'dev-secret-change-me')
_token_serializer = URLSafeTimedSerializer(app.config['SECRET_KEY'], salt='auth-token-v1')

# Initialize Cohere client
co = cohere.Client(config.COHERE_API_KEY)

# Initialize Gemini client
if config.GEMINI_API_KEY and config.GEMINI_API_KEY != "YOUR_GEMINI_API_KEY_HERE":
    genai.configure(api_key=config.GEMINI_API_KEY)
    gemini_model = genai.GenerativeModel('gemini-2.5-flash')
else:
    gemini_model = None


# Database setup
def init_db():
    conn = sqlite3.connect('ebooks.db')
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS books (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            topic TEXT NOT NULL,
            chapters INTEGER NOT NULL,
            template TEXT NOT NULL,
            markdown_content TEXT NOT NULL,
            pdf_path TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

def _create_token(user_id, email):
    return _token_serializer.dumps({'user_id': user_id, 'email': email})

def _verify_token(token, max_age_seconds=60 * 60 * 24 * 7):
    try:
        payload = _token_serializer.loads(token, max_age=max_age_seconds)
        return payload
    except (BadSignature, SignatureExpired):
        return None

def _get_bearer_token():
    auth = request.headers.get('Authorization', '')
    if not auth.startswith('Bearer '):
        return None
    return auth.split(' ', 1)[1].strip() or None

def require_auth(fn):
    def wrapper(*args, **kwargs):
        token = _get_bearer_token()
        if not token:
            return jsonify({'error': 'Authentication required'}), 401
        payload = _verify_token(token)
        if not payload:
            return jsonify({'error': 'Invalid or expired token'}), 401
        request.user = payload
        return fn(*args, **kwargs)
    wrapper.__name__ = fn.__name__
    return wrapper

def generate_chapter(topic, chapter_number):
    """Generate a single chapter using Cohere Chat API"""
    prompt = f"Write Chapter {chapter_number} of an eBook about '{topic}'. " \
             "Include a chapter title and detailed content in Markdown format. " \
             "Make it engaging and informative with proper headings and structure."

    response = co.chat(
        model='command-a-03-2025',
        message=prompt,
        temperature=0.7,
        max_tokens=4000
    )

    return response.text.strip()

def generate_ebook(topic, chapters):
    """Generate the full eBook by combining all chapters"""
    ebook_content = f"# {topic}\n\n"
    ebook_content += f"*Generated on {datetime.now().strftime('%B %d, %Y')}*\n\n"
    
    for i in range(1, chapters + 1):
        print(f"Generating Chapter {i}...")
        chapter_content = generate_chapter(topic, i)
        ebook_content += chapter_content + "\n\n"
    
    return ebook_content

def markdown_to_html(markdown_content):
    """Convert markdown to HTML"""
    return markdown.markdown(markdown_content, extensions=['tables', 'fenced_code'])

def embed_html_template(html_content, template_filename):
    """Embed HTML content into template"""
    template_path = os.path.join('templates', template_filename)
    if os.path.exists(template_path):
        with open(template_path, 'r', encoding='utf-8') as file:
            template = file.read()
        return template.replace('{{MARKDOWN_CONTENT}}', html_content)
    else:
        # Fallback template
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Generated eBook</title>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; margin: 40px; }}
                h1 {{ color: #333; border-bottom: 2px solid #333; }}
                h2 {{ color: #666; }}
                code {{ background: #f4f4f4; padding: 2px 4px; border-radius: 3px; }}
                pre {{ background: #f4f4f4; padding: 10px; border-radius: 5px; overflow-x: auto; }}
            </style>
        </head>
        <body>
            {html_content}
        </body>
        </html>
        """

def convert_html_to_pdf(html_content, pdf_filename):
    """Convert HTML to PDF"""
    options = {
        'page-size': 'A4',
        'margin-top': '0.75in',
        'margin-right': '0.75in',
        'margin-bottom': '0.75in',
        'margin-left': '0.75in',
        'encoding': "UTF-8",
        'no-outline': None,
        'enable-local-file-access': None
    }
    pdfkit.from_string(html_content, pdf_filename, options=options)

@app.route('/api/generate', methods=['POST'])
def generate_ebook_api():
    """API endpoint to generate a new eBook"""
    try:
        data = request.get_json()
        title = data.get('title', '').strip()
        topic = data.get('topic', '').strip()
        chapters = int(data.get('chapters', 5))
        template = data.get('template', 'modern')

        if not title or not topic:
            return jsonify({'error': 'Title and topic are required'}), 400

        if chapters < 1 or chapters > 20:
            return jsonify({'error': 'Chapters must be between 1 and 20'}), 400

        # Generate unique ID
        book_id = str(uuid.uuid4())
        
        # Generate eBook content
        print(f"Generating eBook: {title}")
        ebook_content = generate_ebook(topic, chapters)

        # Create directories if they don't exist
        os.makedirs('generated_books', exist_ok=True)
        os.makedirs('generated_pdfs', exist_ok=True)

        # Save markdown
        markdown_filename = f"generated_books/{book_id}.md"
        with open(markdown_filename, 'w', encoding='utf-8') as file:
            file.write(ebook_content)

        # Convert to HTML
        html_content = markdown_to_html(ebook_content)
        html_template_content = embed_html_template(html_content, f'{template}.html')

        # Convert to PDF
        pdf_filename = f"generated_pdfs/{book_id}.pdf"
        convert_html_to_pdf(html_template_content, pdf_filename)

        # Save to database
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO books (id, title, topic, chapters, template, markdown_content, pdf_path)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (book_id, title, topic, chapters, template, ebook_content, pdf_filename))
        conn.commit()
        conn.close()

        return jsonify({
            'id': book_id,
            'title': title,
            'topic': topic,
            'chapters': chapters,
            'template': template,
            'created_at': datetime.now().isoformat()
        })

    except Exception as e:
        print(f"Error generating eBook: {str(e)}")
        return jsonify({'error': 'Failed to generate eBook'}), 500

@app.route('/api/recent', methods=['GET'])
def get_recent_books():
    """API endpoint to get recently generated books"""
    try:
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            SELECT id, title, topic, chapters, template, created_at
            FROM books
            ORDER BY created_at DESC
            LIMIT 20
        ''')
        books = cursor.fetchall()
        conn.close()

        result = []
        for book in books:
            result.append({
                'id': book[0],
                'title': book[1],
                'topic': book[2],
                'chapters': book[3],
                'template': book[4],
                'created_at': book[5]
            })

        return jsonify(result)

    except Exception as e:
        print(f"Error fetching recent books: {str(e)}")
        return jsonify({'error': 'Failed to fetch recent books'}), 500

@app.route('/api/view/<book_id>', methods=['GET'])
def view_book(book_id):
    """API endpoint to get book details"""
    try:
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            SELECT id, title, topic, chapters, template, created_at
            FROM books
            WHERE id = ?
        ''', (book_id,))
        book = cursor.fetchone()
        conn.close()

        if not book:
            return jsonify({'error': 'Book not found'}), 404

        return jsonify({
            'id': book[0],
            'title': book[1],
            'topic': book[2],
            'chapters': book[3],
            'template': book[4],
            'created_at': book[5]
        })

    except Exception as e:
        print(f"Error fetching book: {str(e)}")
        return jsonify({'error': 'Failed to fetch book'}), 500

@app.route('/api/download/<book_id>', methods=['GET'])
def download_book(book_id):
    """API endpoint to download book as PDF"""
    try:
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            SELECT title, pdf_path
            FROM books
            WHERE id = ?
        ''', (book_id,))
        book = cursor.fetchone()
        conn.close()

        if not book:
            return jsonify({'error': 'Book not found'}), 404

        title, pdf_path = book
        
        if not os.path.exists(pdf_path):
            return jsonify({'error': 'PDF file not found'}), 404

        return send_file(
            pdf_path,
            as_attachment=True,
            download_name=f"{title}.pdf",
            mimetype='application/pdf'
        )

    except Exception as e:
        print(f"Error downloading book: {str(e)}")
        return jsonify({'error': 'Failed to download book'}), 500

@app.route('/api/view/<book_id>/pdf', methods=['GET'])
def view_pdf(book_id):
    """API endpoint to view PDF in browser"""
    try:
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            SELECT pdf_path
            FROM books
            WHERE id = ?
        ''', (book_id,))
        book = cursor.fetchone()
        conn.close()

        if not book:
            return jsonify({'error': 'Book not found'}), 404

        pdf_path = book[0]
        
        if not os.path.exists(pdf_path):
            return jsonify({'error': 'PDF file not found'}), 404

        return send_file(pdf_path, mimetype='application/pdf')

    except Exception as e:
        print(f"Error viewing PDF: {str(e)}")
        return jsonify({'error': 'Failed to view PDF'}), 500


@app.route('/api/books/<book_id>', methods=['DELETE'])
def delete_book(book_id):
    """API endpoint to delete a generated book (DB record + generated files)."""
    try:
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            SELECT pdf_path
            FROM books
            WHERE id = ?
        ''', (book_id,))
        row = cursor.fetchone()

        if not row:
            conn.close()
            return jsonify({'error': 'Book not found'}), 404

        pdf_path = row[0]
        markdown_path = os.path.join('generated_books', f'{book_id}.md')

        cursor.execute('DELETE FROM books WHERE id = ?', (book_id,))
        conn.commit()
        conn.close()

        deleted_files = []
        missing_files = []

        for path in [pdf_path, markdown_path]:
            try:
                if path and os.path.exists(path):
                    os.remove(path)
                    deleted_files.append(path)
                else:
                    missing_files.append(path)
            except Exception as file_err:
                print(f"Error deleting file {path}: {file_err}")

        return jsonify({
            'status': 'deleted',
            'id': book_id,
            'deleted_files': deleted_files,
            'missing_files': missing_files
        })
    except Exception as e:
        print(f"Error deleting book: {str(e)}")
        return jsonify({'error': 'Failed to delete book'}), 500


@app.route('/api/manual/create', methods=['POST'])
def create_manual_ebook():
    """Create a user-authored eBook from rich-text HTML content."""
    try:
        data = request.get_json() or {}
        title = (data.get('title') or '').strip()
        content_html = (data.get('content_html') or '').strip()
        template = data.get('template', 'modern')

        if not title or not content_html:
            return jsonify({'error': 'Title and content are required'}), 400

        # Generate unique ID
        book_id = str(uuid.uuid4())

        # Create directories if they don't exist
        os.makedirs('generated_books', exist_ok=True)
        os.makedirs('generated_pdfs', exist_ok=True)

        # Save original HTML content (even though column is named markdown_content)
        markdown_filename = f"generated_books/{book_id}.md"
        with open(markdown_filename, 'w', encoding='utf-8') as file:
            file.write(content_html)

        # Embed into template and convert to PDF
        html_template_content = embed_html_template(content_html, f'{template}.html')
        pdf_filename = f"generated_pdfs/{book_id}.pdf"
        convert_html_to_pdf(html_template_content, pdf_filename)

        # Derive a simple topic/summary from title for display
        topic = f"Custom eBook created manually by user"
        chapters = 1

        # Save metadata to database
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO books (id, chapters, template, title, topic, markdown_content, pdf_path)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (book_id, title, topic, chapters, template, content_html, pdf_filename))
        conn.commit()
        conn.close()

        return jsonify({
            'id': book_id,
            'title': title,
            'topic': topic,
            'chapters': chapters,
            'template': template,
            'created_at': datetime.now().isoformat()
        })
    except Exception as e:
        print(f"Error creating manual eBook: {str(e)}")
        return jsonify({'error': 'Failed to create manual eBook'}), 500

@app.route('/api/chat', methods=['POST'])
def chat():
    """API endpoint for chatbot using Gemini"""
    try:
        if not gemini_model:
            return jsonify({
                'error': 'Gemini API key not configured. Please add your API key in config.py'
            }), 400

        data = request.get_json()
        message = data.get('message', '').strip()

        if not message:
            return jsonify({'error': 'Message is required'}), 400

        # Create a helpful system prompt for the chatbot
        system_prompt = """You are a helpful assistant for an AI eBook Generator application. 
        Help users with questions about:
        - How to use the eBook generator
        - Troubleshooting issues
        - Understanding features
        - Best practices for creating eBooks
        - General questions about the application
        
        Be friendly, concise, and helpful. If you don't know something, admit it politely."""

        # Combine system prompt with user message
        full_prompt = f"{system_prompt}\n\nUser Question: {message}\n\nAssistant:"

        # Generate response using Gemini
        response = gemini_model.generate_content(full_prompt)
        
        # Handle response - check if response has text attribute
        if hasattr(response, 'text') and response.text:
            response_text = response.text
        elif hasattr(response, 'candidates') and response.candidates:
            response_text = response.candidates[0].content.parts[0].text
        else:
            response_text = str(response)

        return jsonify({
            'response': response_text,
            'timestamp': datetime.now().isoformat()
        })

    except Exception as e:
        print(f"Error in chat endpoint: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Failed to generate chat response: {str(e)}'}), 500

@app.route('/', methods=['GET'])
def root():
    """Root endpoint"""
    return jsonify({
        'message': 'AI eBook Generator API is running',
        'health': '/api/health',
        'generate': '/api/generate (POST)',
        'recent': '/api/recent',
        'chat': '/api/chat (POST)',
        'version': '1.0.0'
    })

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'timestamp': datetime.now().isoformat()})

@app.route('/api/auth/register', methods=['POST'])
def register():
    """Register a new user and return an auth token."""
    try:
        data = request.get_json() or {}
        name = (data.get('name') or '').strip()
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''

        if not name or not email or not password:
            return jsonify({'error': 'Name, email, and password are required'}), 400

        if len(password) < 6:
            return jsonify({'error': 'Password must be at least 6 characters'}), 400

        user_id = str(uuid.uuid4())
        password_hash = generate_password_hash(password)

        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        try:
            cursor.execute(
                'INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)',
                (user_id, name, email, password_hash)
            )
            conn.commit()
        except sqlite3.IntegrityError:
            conn.close()
            return jsonify({'error': 'Email already registered'}), 409
        conn.close()

        token = _create_token(user_id, email)
        return jsonify({
            'token': token,
            'user': {'id': user_id, 'name': name, 'email': email}
        })
    except Exception as e:
        print(f"Error registering user: {str(e)}")
        return jsonify({'error': 'Failed to register'}), 500


@app.route('/api/auth/login', methods=['POST'])
def login():
    """Login and return an auth token."""
    try:
        data = request.get_json() or {}
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''

        if not email or not password:
            return jsonify({'error': 'Email and password are required'}), 400

        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute(
            'SELECT id, name, email, password_hash FROM users WHERE email = ?',
            (email,)
        )
        row = cursor.fetchone()
        conn.close()

        if not row:
            return jsonify({'error': 'Invalid email or password'}), 401

        user_id, name, email_db, password_hash = row
        if not check_password_hash(password_hash, password):
            return jsonify({'error': 'Invalid email or password'}), 401

        token = _create_token(user_id, email_db)
        return jsonify({
            'token': token,
            'user': {'id': user_id, 'name': name, 'email': email_db}
        })
    except Exception as e:
        print(f"Error logging in: {str(e)}")
        return jsonify({'error': 'Failed to login'}), 500


@app.route('/api/auth/me', methods=['GET'])
@require_auth
def me():
    """Return current authenticated user info."""
    try:
        email = request.user.get('email')
        user_id = request.user.get('user_id')
        conn = sqlite3.connect('ebooks.db')
        cursor = conn.cursor()
        cursor.execute('SELECT id, name, email FROM users WHERE id = ? AND email = ?', (user_id, email))
        row = cursor.fetchone()
        conn.close()
        if not row:
            return jsonify({'error': 'User not found'}), 404
        return jsonify({'user': {'id': row[0], 'name': row[1], 'email': row[2]}})
    except Exception as e:
        print(f"Error in /me: {str(e)}")
        return jsonify({'error': 'Failed to fetch user'}), 500

if __name__ == '__main__':
    init_db()
    print("Starting AI eBook Generator API server...")
    print("Frontend should be running on http://localhost:3000")
    print("Backend API running on http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)
