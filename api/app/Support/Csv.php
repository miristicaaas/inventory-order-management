<?php

namespace App\Support;

final class Csv
{
    /**
     * Sel yang diawali =, +, -, @, tab, atau CR dapat dijalankan Excel sebagai rumus (CSV injection).
     * Angka dibiarkan; teks lain diberi tanda petik di depan agar dibaca sebagai teks biasa.
     */
    public static function cell(string|int|null $value): string
    {
        $text = (string) $value;

        return ! is_numeric($text) && preg_match('/^[=+\-@\t\r]/', $text) === 1 ? "'".$text : $text;
    }

    /** @param resource $stream */
    public static function write($stream, array $row): void
    {
        fputcsv($stream, array_map(self::cell(...), $row), escape: '');
    }
}
