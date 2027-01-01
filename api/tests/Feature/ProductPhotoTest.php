<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Product;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductPhotoTest extends TestCase
{
    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
        $this->product = Product::factory()->create();
    }

    private function upload(UploadedFile $photo)
    {
        return $this->post("/api/products/{$this->product->id}/photo", ['photo' => $photo], ['Accept' => 'application/json']);
    }

    public function test_photo_is_redrawn_as_a_smaller_webp(): void
    {
        $this->actingAs($this->user());
        $url = $this->upload(UploadedFile::fake()->image('foto.jpg', 2400, 1200))->assertOk()->json('data.photo_url');

        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/webp');
        [$width, $height, $type] = getimagesizefromstring($response->streamedContent());
        $this->assertSame([1200, 600, IMAGETYPE_WEBP], [$width, $height, $type]);
    }

    public function test_replacing_a_photo_removes_the_old_file_and_changes_the_address(): void
    {
        $this->actingAs($this->user());
        $first = $this->upload(UploadedFile::fake()->image('a.png', 400, 400))->json('data.photo_url');
        $old = $this->product->fresh()->photo_path;
        $second = $this->upload(UploadedFile::fake()->image('b.png', 400, 400))->json('data.photo_url');

        $this->assertNotSame($first, $second);
        Storage::assertMissing($old);
        $this->assertCount(1, Storage::allFiles('product-photos'));
    }

    public function test_files_that_are_not_photos_are_rejected(): void
    {
        $this->actingAs($this->user());
        $this->upload(UploadedFile::fake()->createWithContent('foto.jpg', '<?php echo 1;'))->assertJsonValidationErrors('photo');
        $this->upload(UploadedFile::fake()->createWithContent('foto.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'))->assertJsonValidationErrors('photo');
        $this->upload(UploadedFile::fake()->image('kecil.jpg', 50, 50))->assertJsonValidationErrors('photo');
        $this->assertSame([], Storage::allFiles());
    }

    public function test_only_admin_uploads_and_only_signed_in_users_see_photos(): void
    {
        $this->getJson("/api/products/{$this->product->id}/photo")->assertUnauthorized();
        $this->actingAs($this->user(Role::Warehouse));
        $this->upload(UploadedFile::fake()->image('foto.jpg', 400, 400))->assertForbidden();
        $this->getJson("/api/products/{$this->product->id}/photo")->assertNotFound();
    }
}
