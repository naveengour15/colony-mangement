import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule } from '../../common/decorators/auth.decorators';
import { AuthPayload, ExpenseEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { createMulterOptions } from '../../common/utils/upload.util';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class UpsertExpenseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  category!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount!: number;

  @IsString()
  @IsNotEmpty()
  expense_date!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  bill_no?: string;

  @IsOptional()
  items_detail?: any;
}

@Controller('expenses')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard)
@ActorTypes('user')
@RequireModule('expenses')
export class ExpensesController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  private canManage(actor: AuthPayload): boolean {
    return ['admin', 'president'].includes(actor.role) || actor.permissions.includes('Manage bills');
  }

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('date_from') dateFrom?: string,
    @Query('date_to') dateTo?: string,
    @Query('page') page = '1',
  ) {
    const filter: Record<string, any> = { tenant_id: actor.tenantId };
    if (category) filter.category = category;
    if (dateFrom || dateTo) {
      filter.expense_date = {
        ...(dateFrom ? { $gte: dateFrom } : {}),
        ...(dateTo ? { $lte: dateTo } : {}),
      };
    }

    const result = await this.storage.paginate<ExpenseEntity>(COLLECTIONS.EXPENSES, Number(page) || 1, 15, {
      filter,
      search: q?.trim() ? { fields: ['title', 'category', 'bill_no', 'description'], term: q.trim() } : undefined,
      sort: [{ field: 'expense_date', direction: 'desc' }],
    });

    const all = await this.storage.findAll<ExpenseEntity>(COLLECTIONS.EXPENSES, { filter });
    const totalAmount = all.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const categories = Array.from(new Set(all.map((e) => e.category))).sort();

    return { ...result, totalAmount, categories, canManage: this.canManage(actor) };
  }

  @Get(':id')
  async show(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const expense = await this.storage.findById<ExpenseEntity>(COLLECTIONS.EXPENSES, id);
    if (!expense || expense.tenant_id !== actor.tenantId) throw new NotFoundException('Expense not found');
    return expense;
  }

  @Post()
  @UseInterceptors(FileInterceptor('bill_photo', createMulterOptions('expense-bills')))
  async store(
    @CurrentUser() actor: AuthPayload,
    @Body() dto: UpsertExpenseDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!this.canManage(actor)) throw new ForbiddenException('Not authorized to add expenses');

    let itemsDetail = null;
    if (dto.items_detail) {
      itemsDetail = typeof dto.items_detail === 'string' ? JSON.parse(dto.items_detail) : dto.items_detail;
    }

    const created = await this.storage.create<ExpenseEntity>(COLLECTIONS.EXPENSES, {
      tenant_id: actor.tenantId!,
      title: dto.title.trim(),
      category: dto.category.trim(),
      amount: dto.amount,
      expense_date: dto.expense_date,
      description: dto.description?.trim() || null,
      bill_no: dto.bill_no?.trim() || null,
      bill_photo: file ? `expense-bills/${file.filename}` : null,
      items_detail: itemsDetail,
      created_by: actor.sub,
      created_by_name: actor.name,
    });

    await this.audit.log({ actor, action: 'create_expense', entity: 'expenses', entityId: created.id });
    return { message: 'Expense recorded successfully', expense: created };
  }

  @Put(':id')
  @UseInterceptors(FileInterceptor('bill_photo', createMulterOptions('expense-bills')))
  async update(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() dto: UpsertExpenseDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!this.canManage(actor)) throw new ForbiddenException('Not authorized to edit expenses');

    const expense = await this.storage.findById<ExpenseEntity>(COLLECTIONS.EXPENSES, id);
    if (!expense || expense.tenant_id !== actor.tenantId) throw new NotFoundException('Expense not found');

    let itemsDetail = expense.items_detail;
    if (dto.items_detail !== undefined) {
      itemsDetail = typeof dto.items_detail === 'string' ? JSON.parse(dto.items_detail) : dto.items_detail;
    }

    const updated = await this.storage.update<ExpenseEntity>(COLLECTIONS.EXPENSES, id, {
      title: dto.title.trim(),
      category: dto.category.trim(),
      amount: dto.amount,
      expense_date: dto.expense_date,
      description: dto.description?.trim() || null,
      bill_no: dto.bill_no?.trim() || null,
      bill_photo: file ? `expense-bills/${file.filename}` : expense.bill_photo,
      items_detail: itemsDetail,
    });

    await this.audit.log({ actor, action: 'update_expense', entity: 'expenses', entityId: id });
    return { message: 'Expense updated successfully', expense: updated };
  }

  @Delete(':id')
  async destroy(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    if (actor.role !== 'admin') throw new ForbiddenException('Only Admin can delete expenses');
    const expense = await this.storage.findById<ExpenseEntity>(COLLECTIONS.EXPENSES, id);
    if (!expense || expense.tenant_id !== actor.tenantId) throw new NotFoundException('Expense not found');

    await this.storage.delete(COLLECTIONS.EXPENSES, id);
    await this.audit.log({ actor, action: 'delete_expense', entity: 'expenses', entityId: id });
    return { message: 'Expense deleted' };
  }
}
