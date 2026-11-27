/**
 * API Route: Property by ID
 * 
 * GET /api/properties/[id] - Get property by ID
 * PATCH /api/properties/[id] - Update property
 * DELETE /api/properties/[id] - Delete property
 */

import { NextResponse } from 'next/server';
import { getPropertyById, updateProperty, deleteProperty } from '@/lib/supabase/services/property.service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const property = await getPropertyById(id);

    if (!property) {
      return NextResponse.json({
        success: false,
        message: 'Property not found',
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: property,
    });
  } catch (error) {
    console.error('[API] Error fetching property:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to fetch property',
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await updateProperty(id, body);

    if (!updated) {
      return NextResponse.json({
        success: false,
        message: 'Property not found or update failed',
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Property updated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('[API] Error updating property:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to update property',
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deleted = await deleteProperty(id);

    if (!deleted) {
      return NextResponse.json({
        success: false,
        message: 'Property not found',
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Property deleted successfully',
    });
  } catch (error) {
    console.error('[API] Error deleting property:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to delete property',
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
