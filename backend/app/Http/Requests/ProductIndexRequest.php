<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ProductIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'category' => ['sometimes', 'string'],
            // Comma-separated category slugs to leave out (promotion categories on /shop).
            'excludeCategories' => ['sometimes', 'string', 'max:200'],
            'featured' => ['sometimes', 'in:true,false,1,0'],
            'nameYourPrice' => ['sometimes', 'in:true,false,1,0'],
            'search' => ['sometimes', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
