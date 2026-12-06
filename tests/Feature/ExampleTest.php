<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_landing_page_renders_pts_pas_calculator_directly_without_auth(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200)
            ->assertSee('NilaiSiswa')
            ->assertSee('Kalkulator Nilai PTS')
            ->assertSee('Mata Pelajaran')
            ->assertSee('No Urut')
            ->assertSee('Nama Siswa')
            ->assertSee('Jumlah Benar')
            ->assertSee('Jumlah Salah')
            ->assertSee('Hubungkan File Excel (.xlsx)')
            ->assertSee('Download Excel (.xlsx)');
    }
}
