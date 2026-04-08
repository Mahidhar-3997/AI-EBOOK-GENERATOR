import cohere
import pdfkit
import markdown
import config
import os

# Initialize Cohere client
co = cohere.Client(config.COHERE_API_KEY)

def generate_chapter(topic, chapter_number):
    """Generate a single chapter using Cohere Chat API"""
    prompt = f"Write Chapter {chapter_number} of an eBook about '{topic}'. " \
             "Include a chapter title and detailed content in Markdown format."

    response = co.chat(
        model='command-a-03-2025',
        message=prompt,
        temperature=0.7,
        max_tokens=4000
    )

    return response.text.strip()

def generate_ebook(topic, chapters):
    """Generate the full eBook by combining all chapters"""
    ebook_content = f"# eBook: {topic}\n\n"
    for i in range(1, chapters + 1):
        print(f"Generating Chapter {i}...")
        chapter_content = generate_chapter(topic, i)
        ebook_content += chapter_content + "\n\n"
    return ebook_content

def save_markdown(content, filename):
    with open(filename, 'w', encoding='utf-8') as file:
        file.write(content)

def markdown_to_html(markdown_content):
    return markdown.markdown(markdown_content)

def embed_html_template(html_content, template_filename):
    with open(os.path.join('templates', template_filename), 'r', encoding='utf-8') as file:
        template = file.read()
    return template.replace('{{MARKDOWN_CONTENT}}', html_content)

def convert_html_to_pdf(html_content, pdf_filename):
    pdfkit.from_string(html_content, pdf_filename, options={"encoding": "UTF-8"})

if __name__ == "__main__":
    topic = input("Enter the eBook topic: ")
    chapters = int(input("Enter the number of chapters: "))

    print("Available templates:")
    print("1. Classic")
    print("2. Modern")
    print("3. Minimalist")
    print("4. Elegant")
    print("5. Dark")

    template_choice = int(input("Choose a template (1-5): "))

    template_files = {
        1: 'classic.html',
        2: 'modern.html',
        3: 'minimalist.html',
        4: 'elegant.html',
        5: 'dark.html'
    }

    template_filename = template_files.get(template_choice, 'classic.html')

    print("Generating eBook content...")
    ebook_content = generate_ebook(topic, chapters)

    markdown_filename = topic.replace(" ", "-") + ".md"
    pdf_filename = topic.replace(" ", "-") + ".pdf"

    print(f"Saving Markdown: {markdown_filename}")
    save_markdown(ebook_content, markdown_filename)

    print("Converting Markdown to HTML...")
    html_content = markdown_to_html(ebook_content)

    print(f"Embedding HTML into template: {template_filename}")
    html_template_content = embed_html_template(html_content, template_filename)

    print(f"Converting HTML to PDF: {pdf_filename}")
    convert_html_to_pdf(html_template_content, pdf_filename)

    print(f"eBook '{pdf_filename}' generated successfully!")
