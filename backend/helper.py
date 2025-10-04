from datetime import datetime
import os
import json
import re

_today = datetime.now().strftime("%d-%m-%Y")
log_file = f"logs/log-{_today}.log"
os.makedirs(os.path.dirname(log_file), exist_ok=True)

DEFAULT_CONFIG = {
    'printer_name': 'Xprinter XP-360B',
    'font_name': 'Times New Roman',
    'font_size': 16,
    'font_spacing': 20,
    'word_max_length': 30,
    'margin': 0,
    "y_pos": 0,
    'start_space': 2,
    'api_url': 'http://192.168.0.100/api',
    'host': '0.0.0.0',
    'port': 80
}

def get_date():
    now = datetime.now()
    return now.strftime("%m/%d/%Y %H:%M:%S")

def write_log_file(text, file_name=log_file):
    with open(file_name, "a", encoding='utf-8') as file:
        formatted_text = f"{get_date()} - {text}\n"
        file.write(formatted_text)
        print(formatted_text)


def configure_settings(data_dict=DEFAULT_CONFIG, filename="config.json"):
    if os.path.exists(filename):
        try:
            with open(filename, 'r', encoding='utf-8') as json_file:
                data_dict = json.load(json_file)
            return data_dict
        except FileNotFoundError:
            write_log_file(f"Error: File '{filename}' not found")

        except json.JSONDecodeError:
            write_log_file(f"Error: File '{filename}' contains invalid JSON")
            os.remove(filename)

        except Exception as e:
            write_log_file(f"Error reading JSON file: {e}")
            os.remove(filename)


    try:
        with open(filename, 'w', encoding='utf-8', errors="replace") as json_file:
            json.dump(data_dict, json_file, indent=4, ensure_ascii=False)
    except Exception as e:
        write_log_file(f"Error writing to JSON file: {e}")
    else:
        return data_dict

def split_text_with_hyphen(text, length=30, start_space: str = "  "):
    if not text:
        return text

    # If text is shorter than or equal to needed length, return as is
    if len(text) <= length:
        return text

    result = []
    start = 0

    while start < len(text):
        # If this is the last chunk
        if start + length >= len(text):
            result.append(text[start:])
            break

        # Get chunk of specified length
        chunk = text[start:start + length]

        # If chunk ends with space, add only newline
        # Otherwise add hyphen and newline
        if chunk.endswith(' ') or chunk.endswith('-'):
            chunk += f"\n{start_space}"  # Just add newline after the space
        else:
            chunk += f"-\n{start_space}"

        result.append(chunk)

        # Move to next chunk
        start += length

    return "".join(result)


def format_phone(phone: str) -> str:
    # Keep only digits
    digits = re.sub(r"\D", "", phone)

    # Ensure it starts with 998 (Uzbekistan code)
    if digits.startswith("998"):
        digits = digits
    elif digits.startswith("8"):  # sometimes written as 8XXXXXXXXX
        digits = "998" + digits[1:]
    else:
        digits = "998" + digits

    # Expect 12 digits total (998 + 9 digits)
    if len(digits) != 12:
        return f"Не пр. формат: {phone}"

    # Format: +998 (XX) XXX-XX-XX
    country = "+998"
    code = digits[3:5]
    part1 = digits[5:8]
    part2 = digits[8:10]
    part3 = digits[10:12]

    return f"{country} ({code}) {part1}-{part2}-{part3}"

def delete_receipt_files():
    # Iterate through files in the folder
    for filename in os.listdir('receipts'):
        if filename.endswith('.txt'):
            file_path = os.path.join('receipts', filename)
            os.remove(file_path)


def format_date(date):
    # Parse the input string
    date_string = str(date)
    dt = datetime.strptime(date_string, '%Y-%m-%d %H:%M:%S')
    # Format to desired output
    return dt.strftime('%d.%m.%Y %H:%M')


def center_text_block(text: str, width: int = None, height: int = None) -> str:
    """
    Center-aligns a multi-line text block.

    Args:
        text (str): The multi-line text to be centered.
        width (int, optional): The total width for centering. If None,
                               uses the longest line length.
        height (int, optional): The total number of lines for vertical centering.
                                If None, keeps original number of lines.

    Returns:
        str: Centered multi-line string.
    """
    lines = text.strip().splitlines()
    max_len = max(len(line) for line in lines)
    width = width or max_len

    # Center each line horizontally
    centered_lines = [line.center(width) for line in lines]

    # Add vertical centering if height is given
    if height and height > len(centered_lines):
        total_padding = height - len(centered_lines)
        top_padding = total_padding // 2
        bottom_padding = total_padding - top_padding
        centered_lines = [" " * width] * top_padding + centered_lines + [" " * width] * bottom_padding

    return "\n".join(centered_lines)


def set_url_to_frontend(api_url: str, index_path: str = "frontend/config.js"):
    # Ensure directory exists
    os.makedirs(os.path.dirname(index_path), exist_ok=True)

    # Create JS content
    js_content = f"""window.APP_CONFIG = {{
    API_URL: '{api_url}'
}};"""

    # Write to config.js
    with open(index_path, "w", encoding="utf-8") as f:
        f.write(js_content)

    write_log_file(f"Config file created at {index_path}")

