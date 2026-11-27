/**
 * API Route: Properties
 * 
 * GET /api/properties - Get all properties
 * POST /api/properties - Create a new property
 */

import { NextResponse } from 'next/server';
import { getAllProperties, createProperty, CreatePropertyInput } from '@/lib/supabase/services/property.service';

export async function GET() {
  try {
    const properties = await getAllProperties();
    return NextResponse.json({
      success: true,
      data: properties,
      count: properties.length,
    });
  } catch (error) {
    console.error('[API] Error fetching properties:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to fetch properties',
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: CreatePropertyInput = await request.json();

    if (!body.address || !body.city || !body.state || !body.purchasePrice) {
      return NextResponse.json({
        success: false,
        message: 'Missing required fields: address, city, state, purchasePrice',
      }, { status: 400 });
    }

    const created = await createProperty(body);

    return NextResponse.json({
      success: true,
      message: 'Property created successfully',
      data: created,
    }, { status: 201 });
  } catch (error) {
    console.error('[API] Error creating property:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to create property',
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
