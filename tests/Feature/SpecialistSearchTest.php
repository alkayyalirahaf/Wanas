<?php

namespace Tests\Feature;

use App\Models\Specialist;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class SpecialistSearchTest extends TestCase
{

    protected function setUp(): void
    {
        parent::setUp();

        // These fixtures must never be created in the application's database.
        if (DB::connection()->getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== ':memory:') {
            throw new \RuntimeException('Specialist search tests require in-memory SQLite.');
        }

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('phoneNumber')->nullable();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->rememberToken();
            $table->string('role');
            $table->string('status');
            $table->text('bio')->nullable();
            $table->string('profileImageUrl')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('specialists', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('userId');
            $table->string('specialty');
            $table->text('bio')->nullable();
            $table->string('city')->nullable();
            $table->string('address')->nullable();
            $table->decimal('price', 10, 2);
            $table->string('status');
            $table->timestamps();
        });
    }

    private function specialist(string $name, string $specialty, string $city, int $price = 50): Specialist
    {
        $user = User::factory()->specialistRole()->create(['name' => $name]);

        return Specialist::factory()->create([
            'userId' => $user->id,
            'specialty' => $specialty,
            'city' => $city,
            'price' => $price,
        ]);
    }

    public function test_search_matches_alef_variations_and_diacritics_in_both_directions(): void
    {
        $first = $this->specialist('أحمد', 'إرشاد', 'عمّان');
        $second = $this->specialist('احمد الثاني', 'ارشاد', 'عمان');

        foreach (['احمد', 'أحمد'] as $search) {
            $this->getJson('/api/specialists?' . http_build_query(['search' => $search]))
                ->assertOk()
                ->assertJsonPath('total', 2);
        }

        foreach (['ارشاد', 'إرشاد', 'إِرْشَاد'] as $search) {
            $this->getJson('/api/specialists?' . http_build_query(['search' => $search]))
                ->assertOk()
                ->assertJsonPath('total', 2)
                ->assertJsonFragment(['id' => $first->id])
                ->assertJsonFragment(['id' => $second->id]);
        }

        $this->assertDatabaseHas('specialists', ['id' => $first->id, 'specialty' => 'إرشاد', 'city' => 'عمّان']);
        $this->assertDatabaseHas('users', ['id' => $first->userId, 'name' => 'أحمد']);
    }

    public function test_city_and_specialty_filters_match_normalized_and_exact_text(): void
    {
        $first = $this->specialist('ليلى', 'الإرشاد النفسي', 'عمّان');
        $second = $this->specialist('سارة', 'الارشاد النفسي', 'عمان');
        $this->specialist('عمر', 'العلاج الأسري', 'إربد');

        foreach (['عمان', 'عمّان'] as $city) {
            foreach (['ارشاد', 'إرشاد'] as $specialty) {
                $this->getJson('/api/specialists?' . http_build_query([
                    'city' => $city,
                    'specialty' => $specialty,
                ]))
                    ->assertOk()
                    ->assertJsonPath('total', 2)
                    ->assertJsonFragment(['id' => $first->id])
                    ->assertJsonFragment(['id' => $second->id]);
            }
        }

        $this->getJson('/api/specialists?' . http_build_query(['search' => 'ليلى']))
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $first->id);
    }

    public function test_specialty_search_matches_articles_spacing_and_spelling_variants(): void
    {
        $match = $this->specialist('ليلى', 'الإرشاد الأسري', 'عمّان');
        $this->specialist('عمر', 'العلاج النفسي', 'إربد');

        foreach (['ارشاد اسري', '  الإرشاد   الأسري  ', 'اسرى ارشاد'] as $search) {
            foreach (['search', 'specialty'] as $filter) {
                $this->getJson('/api/specialists?' . http_build_query([$filter => $search, 'city' => 'عمان']))
                    ->assertOk()
                    ->assertJsonPath('total', 1)
                    ->assertJsonPath('data.0.id', $match->id);
            }
        }
    }

    public function test_filters_and_pagination_remain_available(): void
    {
        for ($i = 0; $i < 12; $i++) {
            $this->specialist("أحمد $i", 'إرشاد', 'عمّان', 50);
        }

        $this->specialist('خالد', 'إرشاد', 'عمّان', 100);
        Specialist::factory()->pending()->create(['specialty' => 'إرشاد', 'city' => 'عمّان', 'price' => 50]);

        $filters = [
            'search' => 'احمد',
            'specialty' => 'ارشاد',
            'city' => 'عمان',
            'minPrice' => 40,
            'maxPrice' => 60,
        ];

        $first = $this->getJson('/api/specialists?' . http_build_query($filters + ['page' => 1]))
            ->assertOk()
            ->assertJsonPath('total', 12)
            ->assertJsonPath('current_page', 1)
            ->assertJsonPath('last_page', 2)
            ->assertJsonCount(10, 'data');

        $second = $this->getJson('/api/specialists?' . http_build_query($filters + ['page' => 2]))
            ->assertOk()
            ->assertJsonPath('current_page', 2)
            ->assertJsonCount(2, 'data');

        $firstIds = collect($first->json('data'))->pluck('id');
        $secondIds = collect($second->json('data'))->pluck('id');
        $this->assertCount(0, $firstIds->intersect($secondIds));
    }
}

