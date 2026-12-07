<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_landing_page_renders_score_sum_calculator_and_per_subject_excel_without_kkm(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200)
            ->assertSee('NilaiSiswa')
            ->assertSee('Kalkulator Nilai PTS')
            ->assertSee('Mata Pelajaran')
            ->assertSee('Skor Maksimal')
            ->assertSee('Skor Maks 60')
            ->assertSee('Skor Maks 55')
            ->assertSee('No Urut')
            ->assertSee('Nama Siswa')
            ->assertSee('Skor Mentah')
            ->assertSee('Tabel Acuan Konversi Nilai')
            ->assertSee('Desimal asli:')
            ->assertSee('Download Excel per Mata Pelajaran')
            ->assertSee('Hubungkan File Excel (.xlsx)')
            ->assertDontSee('KKM')
            ->assertDontSee('Tuntas')
            ->assertDontSee('Remedial')
            ->assertDontSee('Jumlah Benar')
            ->assertDontSee('Jumlah Salah');
    }
}
