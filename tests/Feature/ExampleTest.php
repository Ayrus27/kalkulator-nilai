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
            ->assertSee('No Urut')
            ->assertSee('Nama Siswa')
            ->assertSee('Jumlah Skor')
            ->assertSee('Download Excel per Mata Pelajaran')
            ->assertSee('Hubungkan File Excel (.xlsx)')
            ->assertDontSee('KKM')
            ->assertDontSee('Jumlah Benar')
            ->assertDontSee('Jumlah Salah');
    }
}
