import win32ui
import win32print
from win32con import *

from helper import configure_settings, write_log_file, split_text_with_hyphen

config = configure_settings()
font_name = config["font_name"]
font_size = config["font_size"]
font_spacing = config["font_spacing"]
word_max_length = config["word_max_length"]
margin = config["margin"]
printer_name = config["printer_name"]
start_space = config["start_space"]
api_url = config["api_url"]
host = config["host"]
port = config["port"]
Y_POS = config["y_pos"]


def print_label_from_text(text: str, printer_n=printer_name):
    try:
        # Get printer handle
        printer_handle = win32print.OpenPrinter(printer_n)
        hprinter = win32ui.CreateDC()
        hprinter.CreatePrinterDC(printer_n)

        hprinter.StartDoc('User info')
        hprinter.StartPage()

        hprinter.SetMapMode(MM_TWIPS)

        regular_font = win32ui.CreateFont({
            'name': font_name,  # You can change the font family
            'height': int(font_size * font_spacing),  # Multiply by 20 for appropriate scaling
            'weight': 700,  # Normal weight, use 700 for bold
            'underline': True
        })

        small_font = win32ui.CreateFont({
            'name': 'Arial',
            'height': int(font_size * 0.5 * font_spacing * 1.5),
            'weight': 700,
        })

        y_pos = Y_POS # Start from very top (removed the -1440)
        is_small_font = False
        for line in text.split('\n'):
            if "Пр:" in line or "Тх:" in line or "Дт:" in line:
                hprinter.SelectObject(small_font)
                if "-" in line or line[-1] == " ":
                    is_small_font = True
                line_spacing = int(font_size * 0.7 * font_spacing)

            elif is_small_font:
                hprinter.SelectObject(small_font)
                is_small_font = False
                line_spacing = int(font_size * font_spacing)
            else:
                hprinter.SelectObject(regular_font)
                is_small_font = False
                line_spacing = int(font_size * font_spacing)

            hprinter.TextOut(int(margin), int(y_pos), line)
            y_pos -= line_spacing

        hprinter.EndPage()
        hprinter.EndDoc()

        hprinter.DeleteDC()
        win32print.ClosePrinter(printer_handle)

        return True

    except Exception as e:
        write_log_file(f"Error printing: {str(e)}")
        return False
